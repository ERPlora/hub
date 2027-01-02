"""The order of a write's card (``confirm=Confirm(summary=…)``): the data that say what it is first, then what the card
computes, then the rest as the form asks it. A normal card's line is read from its start (``cardLine`` of
@erplora/ui), so a write whose form asks first for something else puts first what the person checks before saying yes:
whom a payment goes to, the cart a line goes into, the guest of a booking."""

from collections.abc import Callable, Collection, Sequence
from typing import Any

from live.assistant import label
from live.context import OperationContext
from live.operations import get

Summary = Callable[[OperationContext, dict, list[dict]], list[dict]]


def put_first(fields: list[dict], names: Sequence[str], *computed: dict, dropped: Collection[str] = ()) -> list[dict]:
    """The data of ``fields`` named in ``names``, in that order (those not said, skipped); then ``computed``; then the
    rest as they came. None twice: a computed datum takes the place of the one said by its name. ``dropped`` are left
    out."""
    leading = sorted((field for field in fields if field["name"] in names), key=lambda field: names.index(field["name"]))
    taken = {*names, *(datum["name"] for datum in computed), *dropped}
    return [*leading, *computed, *(field for field in fields if field["name"] not in taken)]


def said_first(*names: str) -> Summary:
    """The ``summary`` of a card that only puts ``names`` first (``put_first``)."""

    def summary(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
        return put_first(fields, names)

    return summary


def unnamed(write: str, words: Any, *names: str) -> Summary:
    """The ``summary`` of ``write``, which makes something new and may be sent none of the data that say which
    (``names``): ``words``, what its screen calls one without them («New check»), first, as the first of them."""

    def summary(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
        if not all(_blank(arguments.get(name)) for name in names):
            return fields
        title = label(get(write), names[0], None)
        return put_first(fields, (), {"name": names[0], "label": title, "kind": "text", "value": str(words)})

    return summary


def _blank(value: Any) -> bool:
    return not value.strip() if isinstance(value, str) else value in (None, [])


def together(fields: list[dict], name: str, names: Sequence[str]) -> dict | None:
    """The data of ``fields`` named in ``names`` as one datum ``name``, their values in that order (those not said,
    skipped; an amount with its money): what says one thing as one datum of the line (when a series
    repeats: its first day, its time and how often). ``None`` when none was said; one alone, as it is."""
    said = sorted(
        (field for field in fields if field["name"] in names and field["kind"] != "empty"),
        key=lambda field: names.index(field["name"]),
    )
    if not said:
        return None
    if len(said) == 1:
        return said[0]
    return {"name": name, "label": said[0]["label"], "kind": "object", "value": {field["name"]: _value(field) for field in said}}


def _value(field: dict) -> object:
    """A datum's value inside another, as the card's screen reads one there: an amount with its kind and money."""
    if field["kind"] == "money":
        return {key: field[key] for key in ("kind", "value", "money") if key in field}
    return field["value"]
