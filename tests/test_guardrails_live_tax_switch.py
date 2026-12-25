"""Guardrail of what an open screen shows of a tax category that Taxes switches off or back on (TAX-F21).

A product or a service whose category is deactivated cannot be sold, and its row says so with ``needs_tax_setup``.
Every live query whose answer carries that field is re-run when a category is deactivated or activated: otherwise an
open till keeps «VAT missing» on what sells again, or offers what no longer sells, until it is reloaded (hub#4378).
"""

from collections.abc import Iterator
from typing import Any, get_args

from live.live_registry import live_registry
from live.operations import registry
from pydantic import BaseModel

SWITCH = ("tax.category.deactivated", "tax.category.activated")
MARK = "needs_tax_setup"


def schemas_in(annotation: Any) -> Iterator[type[BaseModel]]:
    """The schemas a field's type names: itself, or inside ``X | None``, ``list[X]``…"""
    if isinstance(annotation, type) and issubclass(annotation, BaseModel):
        yield annotation
        return
    for argument in get_args(annotation):
        yield from schemas_in(argument)


def carries(schema: Any, field: str) -> bool:
    """Whether ``schema``, or a schema inside it at any depth, has ``field``."""
    seen: set[type[BaseModel]] = set()
    pending = list(schemas_in(schema))
    while pending:
        current = pending.pop()
        if current in seen:
            continue
        seen.add(current)
        if field in current.model_fields:
            return True
        for info in current.model_fields.values():
            pending.extend(schemas_in(info.annotation))
    return False


def marking_queries() -> set[str]:
    return {name for name in live_registry.subscribable if carries(registry[name].output, MARK)}


def test_the_walk_finds_the_mark_in_the_rows_of_a_page():
    # Positive control: the till's grid and its services answer pages whose rows carry the mark.
    assert marking_queries() >= {"inventory.product.list", "service.service.list_for_sale", "service.catalog.status"}


def test_every_live_query_that_marks_what_cannot_be_sold_follows_a_category_switched_off_or_on():
    for event in SWITCH:
        assert sorted(marking_queries() - live_registry.affected([event])) == [], event
