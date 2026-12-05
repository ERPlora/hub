"""What is left to invoice of a quote, as the rows of its next invoice: each item with the quantity its invoices have not
taken, a section only when one of the rows it heads comes, and every note, as Odoo proposes what is left of an order.
Each item names the quote's item it comes from, so issuing it counts on that one, and carries its product or service and
its tax category."""

from collections.abc import Iterable

from apps.invoice.line_kinds import LineKind
from apps.invoice.models_quote import QuoteLine


def _row(line: QuoteLine, left) -> dict:
    if line.kind != LineKind.ITEM:
        return {"kind": line.kind, "description": line.description}
    return {
        "kind": LineKind.ITEM,
        "description": line.description,
        "quantity": left,
        "unit_price": int(line.unit_price),
        "tax_rate": line.tax_rate,
        "tax_category_key": line.tax_category_key,
        "product_id": line.product_id,
        "service_id": line.service_id,
        "quote_position": line.position,
    }


def rows_left(lines: Iterable[QuoteLine]) -> list[dict]:
    rows: list[dict] = []
    section = None
    for line in lines:
        if line.kind == LineKind.SECTION:
            section = line
            continue
        left = line.quantity - line.invoiced_quantity
        if line.kind == LineKind.ITEM and left <= 0:
            continue
        if section is not None:
            rows.append(_row(section, None))
            section = None
        rows.append(_row(line, left))
    return rows
