"""What another app refuses of an order's line (an option taken off the menu, a course left short), said of that line:
Modifiers, Menus and Sales judge one dish at a time and do not know which of the order it is."""

from collections.abc import Iterator
from contextlib import contextmanager

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict, InvalidPayload

from apps.online_order.models import OrderLine

OPTION_GONE = _("“%(option)s” is no longer offered with “%(dish)s”.")
ABOUT_DISH = _("“%(dish)s”: %(reason)s")


@contextmanager
def on_line(index: int, line: OrderLine | None = None) -> Iterator[None]:
    """A refusal inside comes out on the field ``lines.<index>``, with the other app's own fields under it
    (``lines.1.option_ids.<id>``: the option that is gone). With ``line``, already saved with its names, its message
    names the dish and what is gone from it."""
    field = f"lines.{index}"
    try:
        yield
    except (Conflict, InvalidPayload) as refused:
        fields = refused.fields or {}
        if field in fields:
            raise
        message = _named(line, refused.message, fields) if line else refused.message
        own = {f"{field}.{name}": reason for name, reason in fields.items()}
        raise type(refused)(message, code=refused.code, fields={field: message, **own}) from refused


def _named(line: OrderLine, reason: str, fields: dict[str, str]) -> str:
    """``reason`` with the dish it is about, unless it already names it, or with what is gone from the dish."""
    gone = {name.rpartition(".")[2] for name in fields}
    names = [pick["name"] for pick in _picks(line) if pick["option_id"] in gone]
    if names:
        return str(OPTION_GONE) % {"option": ", ".join(dict.fromkeys(names)), "dish": line.name}
    return reason if line.name in reason else str(ABOUT_DISH) % {"dish": line.name, "reason": reason}


def _picks(line: OrderLine) -> Iterator[dict]:
    """Everything picked for the line: its options or, of a set menu, its dishes with theirs."""
    for pick in line.picks:
        yield pick
        yield from pick.get("options", [])
