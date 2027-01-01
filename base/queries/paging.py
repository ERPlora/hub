"""The answer of a paginated list: its ``rows``, how many there are in all (``total``) and the ``limit`` and ``offset``
it was asked with."""

from collections.abc import Callable
from typing import Any, Protocol

from django.db.models import QuerySet


class Paged(Protocol):
    limit: int
    offset: int


def page(rows: QuerySet, asked: Paged, row: Callable[[Any], Any] | None = None) -> dict[str, Any]:
    """The page of ``rows`` that ``asked`` asks for, each one as ``row`` writes it; the record itself without it."""
    found = rows[asked.offset : asked.offset + asked.limit]
    return page_of(list(found) if row is None else [row(record) for record in found], rows.count(), asked)


def page_of(rows: list, total: int, asked: Paged) -> dict[str, Any]:
    """The same answer with the rows of the page already read and counted: a list that writes them all at once, or
    counts them with another query."""
    return {"rows": rows, "total": total, "limit": asked.limit, "offset": asked.offset}
