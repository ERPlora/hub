"""What the A4 of a quote and of an invoice prints of its table and its free blocks: each section with its title and,
closing its items, its subtotal, which stays on the page of its last item; each note across the table; the blocks above
the table, under the totals and, from the first annex on, after the footnote on pages of their own."""

from collections.abc import Callable, Iterable

from apps.invoice.line_kinds import LineKind, document_blocks, section_subtotals

SUBTOTAL = "subtotal"


def printed_rows(lines: Iterable, item: Callable[[object], dict], money: Callable[[int], str]) -> list[dict]:
    """The rows of the table in their order: ``item(line)`` for an item, the text of a section or a note, and a
    subtotal row where each section's items end."""
    lines = list(lines)
    subtotals = section_subtotals((line.kind, line.base_amount) for line in lines)
    rows: list[dict] = []
    closing = None
    for line, subtotal in zip(lines, subtotals, strict=True):
        if line.kind == LineKind.SECTION:
            rows += _closed(closing, money)
            closing = subtotal
        printed = item(line) if line.kind == LineKind.ITEM else {"description": line.description}
        rows.append({"kind": line.kind, **printed})
    return _kept_together(rows + _closed(closing, money))


def _kept_together(rows: list[dict]) -> list[dict]:
    """The notes that close a section are marked to stay with the row before them: a page never starts with a
    section's subtotal away from its items."""
    for index, row in enumerate(rows):
        before = index - 1
        while row["kind"] == SUBTOTAL and before >= 0 and rows[before]["kind"] == LineKind.NOTE:
            rows[before]["keep"] = True
            before -= 1
    return rows


def _closed(subtotal: int | None, money: Callable[[int], str]) -> list[dict]:
    return [] if subtotal is None else [{"kind": SUBTOTAL, "amount": money(subtotal)}]


def printed_blocks(blocks: list[dict]) -> dict:
    before, after, annexes = document_blocks(blocks)
    return {"blocks_before": before, "blocks_after": after, "annexes": annexes}
