"""What is left to invoice of a quote, as the rows of its next invoice: each item with the quantity its invoices have not
taken, and a section with its notes while one of its items lacks something; a section with no items, only text, keeps
coming. The rows before the first section go together the same way. Each item names the quote's item it comes from, so
issuing it counts on that one, and carries its product or service and its tax category."""

from collections.abc import Iterable, Iterator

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


def _left(line: QuoteLine):
    return line.quantity - line.invoiced_quantity


def _sections(lines: Iterable[QuoteLine]) -> Iterator[tuple[QuoteLine | None, list[QuoteLine]]]:
    """Each section with the rows it heads, after the rows before the first one, which have none."""
    section, rows = None, []
    for line in lines:
        if line.kind == LineKind.SECTION:
            yield section, rows
            section, rows = line, []
        else:
            rows.append(line)
    yield section, rows


def _section_left(section: QuoteLine | None, lines: list[QuoteLine]) -> list[dict]:
    items = [line for line in lines if line.kind == LineKind.ITEM]
    if items and all(_left(item) <= 0 for item in items):
        return []
    rows = [_row(line, _left(line)) for line in lines if line.kind != LineKind.ITEM or _left(line) > 0]
    return [_row(section, None), *rows] if rows and section is not None else rows


def rows_left(lines: Iterable[QuoteLine]) -> list[dict]:
    return [row for section, rows in _sections(lines) for row in _section_left(section, rows)]
