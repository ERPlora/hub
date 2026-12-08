"""The search of a list its screen searches in the browser (the people, the roles, the event log), done on the server
the same way, so that its download holds what the screen shows: the text, trimmed and in any case, inside any of the
fields the screen searches."""

from collections.abc import Iterable, Sequence
from typing import Any


def matching(rows: Iterable[dict[str, Any]], search: str | None, keys: Sequence[str]) -> list[dict[str, Any]]:
    """The ``rows`` holding ``search`` in one of their ``keys``; every one of them without a search."""
    wanted = (search or "").strip().lower()
    rows = list(rows)
    if not wanted:
        return rows
    return [row for row in rows if any(wanted in _text(row.get(key)) for key in keys)]


def _text(value: Any) -> str:
    return "" if value is None else str(value).lower()
