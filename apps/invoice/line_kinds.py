"""The rows of a quote's or a manual invoice's table and the free blocks around it.

A row is an item, a section's title or a note. Only an item carries money: a section or a note is only its description,
with its figures at zero, so nothing fiscal (the breakdown, VeriFactu's record, its fingerprint) ever reads them. A
section groups the items under it, down to the next section, and closes with the sum of their bases.

The free blocks are a list in their order, with one mark (``{"kind": "lines"}``) of where the table and its totals go.
"""

from collections.abc import Iterable

from django.db import models
from django.db.models import Q
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy


class LineKind(models.TextChoices):
    ITEM = "item", pgettext_lazy("document row", "Item")
    SECTION = "section", pgettext_lazy("document row", "Section")
    NOTE = "note", pgettext_lazy("document row", "Note")


LINES_MARK = "lines"
ANNEX = "annex"
#: How a person reads the kind of a free block (the assistant's card says it so).
BLOCK_KINDS = (
    ("text", pgettext_lazy("document block", "Text")),
    (ANNEX, pgettext_lazy("document block", "Annex")),
    (LINES_MARK, pgettext_lazy("document block", "Table of lines")),
)
#: Where an item taken from the catalog comes from, as the assistant and Automations name it.
CATALOG_SOURCES = (
    ("product", pgettext_lazy("catalog item", "Product")),
    ("service", pgettext_lazy("catalog item", "Service")),
)
#: The units of measure an item is counted in and its price is for, as Inventory names them; a count of units has none.
LINE_UNITS = (
    ("kg", _("Kilogram (kg)")),
    ("g", _("Gram (g)")),
    ("t", _("Tonne (t)")),
    ("l", _("Litre (l)")),
    ("ml", _("Millilitre (ml)")),
    ("min", _("Minute (min)")),
    ("h", _("Hour (h)")),
)
#: What a section or a note of a quote keeps at zero; an invoice's line has a discount and a surcharge too.
QUOTE_FIGURES = ("quantity", "unit_price", "tax_rate", "base_amount", "tax_amount", "total_amount")
INVOICE_FIGURES = (*QUOTE_FIGURES, "discount_amount", "surcharge_rate")


def kind_field() -> models.CharField:
    return models.CharField(
        pgettext_lazy("document row", "kind"),
        max_length=10,
        choices=LineKind.choices,
        default=LineKind.ITEM,
        db_default=LineKind.ITEM,
    )


def figures_only_on_items(name: str, figures: tuple[str, ...]) -> models.CheckConstraint:
    return models.CheckConstraint(condition=Q(kind=LineKind.ITEM) | Q(**dict.fromkeys(figures, 0)), name=name)


def section_subtotals(rows: Iterable[tuple[str, int]]) -> list[int | None]:
    """The subtotal of each ``(kind, base)`` row: a section's, the bases of its items; none on an item or a note."""
    subtotals: list[int | None] = []
    section = None
    for kind, base in rows:
        subtotals.append(0 if kind == LineKind.SECTION else None)
        if kind == LineKind.SECTION:
            section = len(subtotals) - 1
        elif kind == LineKind.ITEM and section is not None:
            subtotals[section] += base
    return subtotals


def document_blocks(blocks: list[dict]) -> tuple[list[dict], list[dict], list[dict]]:
    """The free blocks above the table, the ones under the totals and, from the first annex after the table on, the
    ones that start a new page after the footnote."""
    if not blocks:
        return [], [], []
    mark = next(index for index, block in enumerate(blocks) if block["kind"] == LINES_MARK)
    after = blocks[mark + 1 :]
    first_annex = next((index for index, block in enumerate(after) if block["kind"] == ANNEX), len(after))
    return blocks[:mark], after[:first_annex], after[first_annex:]


def with_subtotals(rows: list[dict]) -> list[dict]:
    """``rows`` (with their ``kind`` and ``base_amount``), each with its ``subtotal``."""
    subtotals = section_subtotals((row["kind"], row["base_amount"]) for row in rows)
    return [{**row, "subtotal": subtotal} for row, subtotal in zip(rows, subtotals, strict=True)]
