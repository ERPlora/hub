"""What an event brought the last time it happened in this business: its row of the outbox, and the names and kinds of its data."""

import datetime as dt
import re
from collections.abc import Collection, Iterator
from typing import Any

from live.assistant import is_uuid
from live.context import OperationContext
from live.models import OutboxEvent

from apps.flow import document, phrasing
from base.home.device_notices import moment

#: A figure kept as text: JSON has no decimals. A code («0042») has no decimal part.
_DECIMAL = re.compile(r"-?\d+\.\d+")


def last_event(ctx: OperationContext, name: str) -> OutboxEvent | None:
    return (
        OutboxEvent.objects.filter(scope_kind=ctx.scope.kind, name=name)
        .order_by("-created_at", "-id")
        .first()
    )


def _paths(value: dict[str, Any], prefix: str) -> Iterator[str]:
    """The path of each datum of ``value``, as «Which data?» offers them (``flatten`` of ``frontend/lib/document.ts``):
    what an object holds instead of the object, and nothing of a list, which no path reads."""
    for key, inner in value.items():
        path = f"{prefix}.{key}"
        if not document.is_path(path) or isinstance(inner, list):
            continue
        if isinstance(inner, dict):
            yield from _paths(inner, path)
        else:
            yield path


def _text_kind(text: str) -> str:
    if is_uuid(text):
        return "id"
    if _DECIMAL.fullmatch(text):
        return "number"
    try:
        when = moment(text)
    except ValueError:
        return "text"
    if isinstance(when, dt.datetime):
        return "date_time"
    return "date" if isinstance(when, dt.date) else "time"


def _value_kind(value: Any) -> str:
    if value is None:
        return "empty"
    if isinstance(value, bool):
        return "yes_no"
    return _text_kind(value) if isinstance(value, str) else "number"


def kinds(payload: dict[str, Any], amounts: Collection[str], choices: Collection[str]) -> dict[str, str]:
    """What each datum of ``payload`` is, by path: an amount or a value of a list when the app of its event declares it
    (``amounts``, ``choices``: their names), and else what its value is."""
    declared = {f"input.{name}": "choice" for name in choices} | {f"input.{name}": "amount" for name in amounts}
    data = {"input": payload}
    return {path: declared.get(path) or _value_kind(document.lookup(path, data)[1]) for path in _paths(payload, "input")}


def brought(ctx: OperationContext, name: str, amounts: Collection[str], choices: Collection[str]) -> dict[str, dict[str, str]]:
    """The data the last event ``name`` brought, by path, each with its name on the screens in the active language and its
    kind (``kinds``); none when it has not happened here. Never their values, which only ``flow.event.sample`` gives, to
    who manages."""
    event = last_event(ctx, name)
    if event is None:
        return {}
    said = phrasing.current()
    found = kinds(event.payload, amounts, choices)
    return {path: {"name": phrasing.path_label(path, said), "kind": kind} for path, kind in found.items()}
