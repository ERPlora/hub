"""Reading a list whole. A list is any registered read of an app that answers its rows: ``rows`` in the apps' lists,
and in the platform's own (approvals, failed events, people, roles, the event log) the field ``PLATFORM_ROWS`` names,
called after what they are. One that takes ``limit`` and ``offset`` and answers its ``total`` is read a page at a
time; one that takes neither gives the whole list in one answer (a report of a period, the roles). It is called by its
name with the context of whoever asks (``base.operations``), so its permission, its app being on and the columns that
person may see apply as on its screen. Its pages are read one after the other with the filters, the search and the
order it is asked with, each row once: a row that a new one pushes to the next page is not read twice. A list longer
than the caller allows is refused by its first page, before the rest is read. What reads a list whole (Reports' data,
the download of a list) reads it here."""

import typing
from collections.abc import Iterator

from live.context import OperationContext
from live.operations import Operation, registry
from pydantic import BaseModel

from base import operations as platform
from base.exports import visible_columns

#: Rows asked per call: the most a list gives at once.
PAGE = 100
#: The paging of a list is the reader's own.
PAGING = frozenset({"limit", "offset"})
#: The field of the answer holding the rows of each of the platform's lists; every other list names it ``rows``.
PLATFORM_ROWS = {
    "base.approval.list": "approvals",
    "base.failed_event.list": "items",
    "base.person.list": "people",
    "base.role.list": "roles",
    "base.event.list": "entries",
}


class TooManyRows(Exception):
    """The list holds ``total`` rows, more than the caller reads."""

    def __init__(self, total: int) -> None:
        super().__init__(total)
        self.total = total


def list_operation(name: str) -> Operation | None:
    """The registered read ``name`` when it is a list; ``None`` for any other name."""
    op = registry.get(name)
    if op is None or op.kind != "query" or _rows_field(op) is None:
        return None
    return op if paged(op) or not PAGING & set(op.input.model_fields) else None


def row_schema(op: Operation) -> type[BaseModel]:
    """The schema of one row of the list ``op``."""
    return _records(op.output.model_fields[_rows_field(op)].annotation)


def _rows_field(op: Operation) -> str | None:
    """The field of ``op``'s answer that holds its rows; ``None`` when it holds no records."""
    name = PLATFORM_ROWS.get(op.name, "rows")
    field = op.output.model_fields.get(name)
    return name if field is not None and _records(field.annotation) is not None else None


def _records(annotation) -> type[BaseModel] | None:
    """The schema of the records a ``list[...]`` holds; ``None`` for anything else."""
    if typing.get_origin(annotation) is not list:
        return None
    (item,) = typing.get_args(annotation) or (None,)
    return item if isinstance(item, type) and issubclass(item, BaseModel) else None


def paged(op: Operation) -> bool:
    """Whether the list ``op`` is read a page at a time: it takes ``limit`` and ``offset`` and answers its ``total``."""
    return PAGING <= set(op.input.model_fields) and "total" in op.output.model_fields


def columns(ctx: OperationContext, op: Operation) -> list[str]:
    """The columns of the list ``op`` that ``ctx``'s person sees, in the order of its rows."""
    return visible_columns(ctx, row_schema(op))


def money_columns(op: Operation) -> frozenset[str]:
    """The columns of the list ``op`` that hold an amount, in minor units of its currency."""
    properties = row_schema(op).model_json_schema()["properties"]
    return frozenset(name for name, prop in properties.items() if prop.get("money") is True)


def pages(ctx: OperationContext, name: str, params: dict, *, most: int) -> Iterator[list]:
    """Each page of the list ``name`` asked with ``params`` for ``ctx``'s person, without the rows already read;
    ``TooManyRows`` when it holds more than ``most``. The refusals of the list reach the caller as they are."""
    op = registry[name]
    field = _rows_field(op)
    asked = {key: value for key, value in params.items() if key not in PAGING}
    if not paged(op):
        rows = getattr(platform.call(ctx, name, asked), field)
        if len(rows) > most:
            raise TooManyRows(len(rows))
        yield rows
        return
    seen: set = set()
    offset = 0
    while True:
        page = platform.call(ctx, name, {**asked, "limit": PAGE, "offset": offset})
        rows = getattr(page, field)
        if page.total > most:
            raise TooManyRows(page.total)
        yield [row for row in rows if _first_time(row, seen)]
        offset += PAGE
        if len(rows) < PAGE or offset >= page.total:
            return


def _first_time(row, seen: set) -> bool:
    key = getattr(row, "id", None)
    if key is None:
        return True
    if key in seen:
        return False
    seen.add(key)
    return True
