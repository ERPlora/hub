"""A list of objects on the card of a write, each item in the words its app's screen says it with: a payment method
with its suggestions («Tarjeta: 5 %, 10 %, 2,00 €»), a step of an automation as its editor names it. Its write names
who says them, by the datum of the list (``ai={"items": {"<datum>": <who>}}``); the card, which says a line by its
names and figures, counts one whose items carry their own settings («Métodos: 1 elemento»)."""

from collections.abc import Callable
from typing import Any

from live.assistant import NAMED
from live.context import OperationContext
from live.operations import Operation
from pydantic import ValidationError

from . import card_marks

#: Who says the items of a list: the person and the list as the write takes it (each item validated by its schema) →
#: the words of each item, in their order, in the active language; ``None`` when it cannot say every one (a record it
#: cannot read), and then the card counts them.
ItemWords = Callable[[OperationContext, list], list[str] | None]


def said(op: Operation, ctx: OperationContext, fields: list[dict], taken: dict) -> list[dict]:
    """``fields`` with each list whose write names who says its items in those words (``NAMED``). ``taken``: the data
    as the write takes them. A list the write refuses, or whose words leave an item out, stays as it came."""
    sayers = op.ai.get("items") if isinstance(op.ai, dict) else None
    if not isinstance(sayers, dict):
        return fields
    return [_said(op, ctx, field, sayers.get(field["name"]), taken) for field in fields]


def _said(op: Operation, ctx: OperationContext, field: dict, say: Any, taken: dict) -> dict:
    validator = card_marks.taker(op, field["name"])
    if field["kind"] != "list" or not callable(say) or validator is None:
        return field
    try:
        items = validator.validate_python(taken.get(field["name"]))
    except ValidationError:
        return field
    words = say(ctx, items)
    if not _says_each(words, items):
        return field
    return {**field, "value": words, NAMED: True}


def _says_each(words: Any, items: list) -> bool:
    """Whether ``words`` say each of ``items``, one text with more than blanks each: never fewer nor more."""
    return (
        isinstance(words, list)
        and len(words) == len(items)
        and all(isinstance(word, str) and word.strip() for word in words)
    )
