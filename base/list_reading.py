"""Reading a list whole. A list is any registered read of an app that answers a page of rows (``rows`` and ``total``)
and takes ``limit`` and ``offset``, or one that answers all its rows at once (``rows``, and neither ``limit`` nor
``offset``: a report of a period); it is called by its name with the context of whoever asks (``base.operations``),
so its permission, its app being on and the columns that person may see apply as on its screen. Its pages are read
one after the other with the filters, the search and the order it is asked with, each row once: a row that a new one
pushes to the next page is not read twice. A list longer than the caller allows is refused by its first page, before
the rest is read. What reads a list whole (Reports' data, the download of a list) reads it here."""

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


class TooManyRows(Exception):
    """The list holds ``total`` rows, more than the caller reads."""

    def __init__(self, total: int) -> None:
        super().__init__(total)
        self.total = total


def list_operation(name: str) -> Operation | None:
    """The registered read ``name`` when it is a list; ``None`` for any other name."""
    op = registry.get(name)
    if op is None or op.kind != "query" or "rows" not in op.output.model_fields:
        return None
    if not (_paged(op) or not PAGING & set(op.input.model_fields)):
        return None
    row = typing.get_args(op.output.model_fields["rows"].annotation)
    return op if row and isinstance(row[0], type) and issubclass(row[0], BaseModel) else None


def _paged(op: Operation) -> bool:
    return PAGING <= set(op.input.model_fields) and "total" in op.output.model_fields


def row_schema(op: Operation) -> type[BaseModel]:
    """The schema of one row of the list ``op``."""
    return typing.get_args(op.output.model_fields["rows"].annotation)[0]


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
    asked = {key: value for key, value in params.items() if key not in PAGING}
    if not _paged(registry[name]):
        yield _whole(platform.call(ctx, name, asked).rows, most)
        return
    seen: set = set()
    offset = 0
    while True:
        page = platform.call(ctx, name, {**asked, "limit": PAGE, "offset": offset})
        if page.total > most:
            raise TooManyRows(page.total)
        yield [row for row in page.rows if _first_time(row, seen)]
        offset += PAGE
        if len(page.rows) < PAGE or offset >= page.total:
            return


def _whole(rows: list, most: int) -> list:
    if len(rows) > most:
        raise TooManyRows(len(rows))
    return rows


def _first_time(row, seen: set) -> bool:
    key = getattr(row, "id", None)
    if key is None:
        return True
    if key in seen:
        return False
    seen.add(key)
    return True
