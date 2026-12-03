"""The layout of a quote or an invoice besides its figures, as it is written and read: the kind of each row of its table,
the free blocks around the table and their kinds. Pure: it writes nothing (``tests/test_document_layout.py``).

A row is an item, with its money, or a section or a note, with only its text: a section titles the items below it up to
the next section and closes with their subtotal. A block is a text with a title or an annex (a text that starts on a new
page), or the mark of where the table and the totals go. None of it is fiscal.
"""

from collections.abc import Iterable

from django.utils.translation import pgettext_lazy

ITEM, SECTION, NOTE = "item", "section", "note"
ROW_KINDS = (
    (ITEM, pgettext_lazy("document row", "Item")),
    (SECTION, pgettext_lazy("document row", "Section")),
    (NOTE, pgettext_lazy("document row", "Note")),
)
TEXT, ANNEX, LINES = "text", "annex", "lines"
BLOCK_KINDS = (
    (TEXT, pgettext_lazy("document block", "Text with a title")),
    (ANNEX, pgettext_lazy("document block", "Annex")),
    (LINES, pgettext_lazy("document block", "Lines and totals")),
)
#: The figures of a section or a note: every one at zero.
TEXT_ONLY = {"quantity": 0, "unit_price": 0, "tax_rate": 0, "base_amount": 0, "tax_amount": 0, "total_amount": 0}


def in_place(rows: Iterable, figures: Iterable[dict]) -> list[dict]:
    """What is written of each of ``rows`` in their order: an item, the next of ``figures``; a section or a note, its
    text with every figure at zero. A ``ValueError`` when ``figures`` are not one per item."""
    given = iter(figures)
    written = []
    for row in rows:
        if row.kind != ITEM:
            written.append({"kind": row.kind, "description": row.description, **TEXT_ONLY})
            continue
        found = next(given, None)
        if found is None:
            raise ValueError("an item without its figures")
        written.append({"kind": ITEM, **found})
    if next(given, None) is not None:
        raise ValueError("figures without their item")
    return written


def with_subtotals(rows: list[dict]) -> list[dict]:
    """``rows`` in their order, each with its ``subtotal``: a section's, the sum of the bases of its items; none for any
    other row."""
    sums = []
    for row in rows:
        if row["kind"] == SECTION:
            sums.append(0)
        elif row["kind"] == ITEM and sums:
            sums[-1] += row["base_amount"]
    totals = iter(sums)
    return [{**row, "subtotal": next(totals) if row["kind"] == SECTION else None} for row in rows]


def numbered(blocks: list[dict]) -> list[dict]:
    """The blocks in their order, each with its position (1, 2…)."""
    return [{"position": position, **block} for position, block in enumerate(blocks, start=1)]
