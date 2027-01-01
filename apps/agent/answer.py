"""How the agent hands over the answer of a task: with a tool of its own, whose ``text``, and what the task asks for beside
it, is all that is used or sent. What it says around it (what it did, what it doubts) is sent to nobody."""

import json
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import Any

from live.assistant import error_content

from apps.agent.gateway import Call

NAME = "answer"
#: What the instructions say of it.
RULE = f"Give your answer by calling `{NAME}`: nothing you write outside it is read or sent."
#: What the agent hears when it answers before its other calls are back.
TOO_EARLY = error_content("not_made", f"Not taken: call `{NAME}` alone, once you have what your other tools give.")
#: What it is asked when it answers without the tool.
AGAIN = f"Give that answer with `{NAME}`."
_TEXT = (
    "Only the text to use or send, word for word: no introduction, no quotation marks and nothing about what you did, "
    "thought or doubt, unless it is what was asked for."
)


@dataclass(frozen=True)
class Answer:
    text: str
    #: What the task asked for beside it, by name.
    also: dict[str, str] = field(default_factory=dict)


def tool(also: Mapping[str, str]) -> dict:
    """The tool of a task that asks for ``also`` beside the answer: each datum by its name, with what to write in it."""
    asked = {"text": _TEXT, **also}
    return {
        "type": "function",
        "name": NAME,
        "description": "Gives the answer of your task, once your work is done. Its text is used or sent as it is, often "
        "to a customer.",
        "parameters": {
            "type": "object",
            "properties": {name: {"type": "string", "description": said} for name, said in asked.items()},
            "required": list(asked),
        },
    }


def handed_over(calls: Iterable[Call], also: Iterable[str]) -> Answer | None:
    """What the last of ``calls`` that reads hands over; ``None`` when none does."""
    for call in reversed(list(calls)):
        try:
            sent = json.loads(call.arguments)
        except ValueError:
            continue
        if isinstance(sent, dict) and isinstance(sent.get("text"), str):
            return Answer(_words(sent["text"]), {name: _words(sent.get(name)) for name in also})
    return None


def _words(value: Any) -> str:
    return value.strip() if isinstance(value, str) else ""
