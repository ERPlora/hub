"""The assistant's cards of Invoicing said with a ``summary`` of their own: an invoice made by hand (``lines``), each
line's typed rate as the invoice prints it, a percentage («10 %»), never a bare figure beside its quantity and its price;
and a template's logo (``logo``)."""

from django.utils import translation
from live.assistant import NAMED
from live.context import OperationContext

from apps.invoice.queries.documents import percent
from base.assistant.card_order import put_first


def lines(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """The card's ``lines``, each with its rate as a percentage, when the card says them one by one (``NAMED``: then
    every rate is a figure)."""
    return [
        {**field, "value": [_line(line) for line in field["value"]]} if field["name"] == "lines" and field.get(NAMED) else field
        for field in fields
    ]


def logo(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """The template and the image attached, by its name alone: its file's name and type say it again."""
    return put_first(fields, ("template_id",), dropped=("filename", "content_type"))


def _line(line: dict) -> dict:
    rate = line.get("tax_rate")
    return line if rate in (None, "") else {**line, "tax_rate": percent(rate, translation.get_language() or "en")}
