"""What the assistant's cards of Reports say in the words of its screens: a new report without a name, the lists it is
opened with, and the empty period, which is every date."""

from django.utils.translation import gettext
from live.context import OperationContext

from apps.reports import exporting, sources
from base.assistant import card_order

_unnamed = card_order.unnamed("reports.report.create", exporting.UNTITLED, "title")


def with_every_date_said(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    return [
        {**field, "kind": "text", "value": str(exporting.ALL_TIME)}
        if field["name"] == "period" and arguments.get("period") == ""
        else field
        for field in fields
    ]


def new_report(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    return card_order.put_first(_unnamed(ctx, arguments, with_every_date_said(ctx, arguments, fields)), ("title",))


def opened_with(ctx: OperationContext, items: list) -> list[str] | None:
    """Each list with its filters as its screen shows them; ``None`` when a filter comes without those words."""
    if any(item.params and not item.shown for item in items):
        return None
    return [" · ".join((item.name or gettext(sources.source_of(item.key).name), *item.shown)) for item in items]
