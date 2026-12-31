"""erplora.com's doors of the agent: its turn (``POST /internal/agent/turn``) and what the business spent of its replies
this month (``/internal/agent/usage``), signed as every ``/internal`` call and naming the business by its host.

erplora.com chooses the model, counts the replies and keeps nothing of the conversation. A first turn takes a reply; one
that brings back what the tools it asked for gave, with their ``continuation``, takes none. A failure that waiting may
mend (``retriable``, a 5xx without a word, a rate limit, a door not reached) is tried again after ``PAUSES``: a turn
repeated repeats nothing of the business, whose operations the Hub runs."""

import json
import time
from dataclasses import dataclass
from typing import Any

import httpx
from django.conf import settings

from base import signing
from base.auth import saas_internal_url

TURN_PATH = "/internal/agent/turn"
USAGE_PATH = "/internal/agent/usage"
#: The seconds before the second and the third try.
PAUSES = (1, 3)
#: The model thinks before it answers.
TURN_TIMEOUT = httpx.Timeout(15.0, read=60.0)
USAGE_TIMEOUT = 15.0


class Failed(Exception):
    """A turn that gave no answer: why (erplora.com's code or one of ours) and whether waiting may mend it."""

    def __init__(self, code: str, retriable: bool = False) -> None:
        super().__init__(code)
        self.code, self.retriable = code, retriable


@dataclass(frozen=True)
class Call:
    """A tool the model asks for, its data as JSON text."""

    id: str
    name: str
    arguments: str


@dataclass(frozen=True)
class Said:
    text: str
    calls: tuple[Call, ...] = ()
    continuation: str | None = None


def turn(hub: str, *, messages: list[dict], tools: list[dict], instructions: str, **more: str | None) -> Said:
    """One turn of the conversation: its words, the tools the model asks for and their ``continuation``. ``more``: how much
    the model thinks (``level``) and, bringing back what its tools gave, the ``continuation`` it came with."""
    payload: dict[str, Any] = {"hub": hub, "messages": messages, "tools": tools, "instructions": instructions}
    payload.update({name: value for name, value in more.items() if value})
    for pause in PAUSES:
        try:
            return _said(_posted(TURN_PATH, payload, TURN_TIMEOUT))
        except Failed as failed:
            if not failed.retriable:
                raise
            time.sleep(pause)
    return _said(_posted(TURN_PATH, payload, TURN_TIMEOUT))


def usage(hub: str) -> dict:
    """The business's month: ``{used, limit, resets_at, demo}``, as erplora.com counts it."""
    return _posted(USAGE_PATH, {"hub": hub}, USAGE_TIMEOUT)


def _posted(path: str, payload: dict, timeout: float | httpx.Timeout) -> dict:
    body = json.dumps(payload, ensure_ascii=False).encode()
    headers = {
        "Content-Type": "application/json",
        **signing.signed_headers("POST", path, body, int(time.time()), settings.INTERNAL_SHARED_SECRET),
    }
    try:
        response = httpx.post(saas_internal_url(path), content=body, headers=headers, timeout=timeout)
    except httpx.HTTPError:
        raise Failed("agent.unreachable", True) from None
    try:
        answered = response.json()
    except ValueError:
        answered = None
    if response.status_code < 300 and isinstance(answered, dict):
        return answered
    raise _failure(response.status_code, answered)


def _failure(status: int, answered: Any) -> Failed:
    error = answered.get("error") if isinstance(answered, dict) else None
    error = error if isinstance(error, dict) else {}
    code = str(error.get("code") or "agent.unavailable")
    if "retriable" in error:
        return Failed(code, bool(error["retriable"]))
    return Failed(code, status >= 500 or code == "rate_limited")


def _said(body: dict) -> Said:
    items = [item for item in body.get("output") or [] if isinstance(item, dict)]
    texts = [
        str(part.get("text") or "")
        for item in items
        if item.get("type") == "message"
        for part in item.get("content") or []
        if isinstance(part, dict)
    ]
    calls = tuple(
        Call(str(item.get("call_id")), str(item.get("name")), str(item.get("arguments") or "{}"))
        for item in items
        if item.get("type") == "function_call"
    )
    token = body.get("continuation")
    return Said("".join(texts).strip(), calls, str(token) if token else None)
