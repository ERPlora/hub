"""What a quote and a manual invoice say besides their items' money: the kind of each row of their table, the catalogue's
product or service and the tax category an item names, their free blocks in their order and the person they are
addressed to («attention of»)."""

from decimal import Decimal
from typing import Annotated, Any, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _, gettext_noop
from django.utils.translation import ngettext_lazy
from ninja import Field, Schema
from pydantic import AfterValidator, BeforeValidator, model_validator

from apps.invoice.line_kinds import ANNEX, LINES_MARK, LineKind
from apps.invoice.schemas.fields import EXAMPLE_PRODUCT_ID, EXAMPLE_SERVICE_ID, _blank_to_none, _refused, _text
from apps.tax.schemas.references import A_TAX_CATEGORY, ITS_TAX_CATEGORY
from base.schemas.assistant import IN_OWN_WORDS, names

NO_ITEM = _("Add at least one item.")
TOO_MANY_ROWS = ngettext_lazy(
    "At most %(most)s row fits, counting items, sections and notes, and there are %(rows)s.",
    "At most %(most)s rows fit, counting items, sections and notes, and there are %(rows)s.",
    "most",
)
ONE_TABLE = _("The lines go in one place only: send at most one block of kind lines.")
EMPTY_BLOCK = _("Write the text of the block.")
ITEM_NEEDS = _("An item needs its quantity, its price and its tax.")

TITLE_MAX_LENGTH = 200
BODY_MAX_LENGTH = 20000
MAX_BLOCKS = 50
MAX_ROWS = 100
Kind = Literal[*LineKind.values]
KIND = (
    "item (the default), section (a title that groups the items under it, with their subtotal) or note (a line of "
    "text). A section or a note carries only its description."
)
CONTACT = "The customer's contact person it is addressed to, printed under the customer's name."
BLOCKS = (
    "Free blocks in their order: text, or annex (a text on a new page), each a title and plain text. One block of kind "
    "lines marks the place of the lines and the totals; without it, the blocks are printed after the totals."
)
TaxCategoryIn = Annotated[
    _text(255) | None,
    BeforeValidator(_blank_to_none),
    Field(
        description="Tax category of the Taxes app (key, name or alias): its rule today gives the rate and the "
        "qualification. Without it, tax_rate is charged as domestic VAT, subject.",
        json_schema_extra=A_TAX_CATEGORY,
        examples=["general"],
    ),
]
ProductIn = Annotated[
    UUID | None,
    Field(
        description="Product of the Inventory app it refers to, if any.",
        json_schema_extra=names("invoice.record.get", by="product_id"),
        examples=[EXAMPLE_PRODUCT_ID],
    ),
]
ServiceIn = Annotated[
    UUID | None,
    Field(
        description="Service of the Services app it refers to, if any.",
        json_schema_extra=names("invoice.record.get", by="service_id"),
        examples=[EXAMPLE_SERVICE_ID],
    ),
]


class BlockIn(Schema):
    kind: Literal["text", "annex", "lines"] = Field(
        description="text, annex or lines.", json_schema_extra={"choices_of": "block_kind"}, examples=["text"]
    )
    title: _text(TITLE_MAX_LENGTH) = Field(
        "",
        title=gettext_noop("Title"),
        description="Its title; may be empty.",
        json_schema_extra=IN_OWN_WORDS,
        examples=["Payment terms"],
    )
    body: _text(BODY_MAX_LENGTH) = Field(
        "", description="Its plain text, with its line breaks.", json_schema_extra=IN_OWN_WORDS,
        examples=["50% on booking and the rest on the day of the event."]
    )

    @model_validator(mode="after")
    def _written(self):
        if self.kind != LINES_MARK and not self.body:
            raise _refused(type(self).__name__, "body", str(EMPTY_BLOCK), self.body)
        return self


class DocumentLineOut(Schema):
    """A row of a quote's or an invoice's table as it is read: an item with its money and the product or service it
    came from, or a section, with the subtotal of its items, or a note."""

    position: int = Field(description="Its place in the document's table, from 1.")
    kind: Kind = Field(
        description="item (a priced row), section (a title that groups the items under it, with their subtotal) or "
        "note (a line of text)."
    )
    description: str = Field(
        description="What the row says: what is invoiced or quoted, a section's title or a note's text."
    )
    quantity: Decimal = Field(description="Quantity, up to three decimals.")
    tax_rate: Decimal = Field(description="Tax rate of the row, % (VAT, IGIC or IPSI).")
    tax_category_key: str = Field(
        description="Key of the tax category of the Taxes app that gave its rate; empty for a rate typed by hand.",
        json_schema_extra=ITS_TAX_CATEGORY,
    )
    base_amount: int = Field(
        description="Taxable base of the row, after its discount and without tax, in the minor unit of its currency.",
        json_schema_extra={"money": True},
    )
    tax_amount: int = Field(
        description="Tax of the row, in the minor unit of its currency.", json_schema_extra={"money": True}
    )
    total_amount: int = Field(
        description="Total of the row with tax, in the minor unit of its currency.", json_schema_extra={"money": True}
    )
    subtotal: int | None = Field(
        description="A section's subtotal in cents: its items' bases.", json_schema_extra={"money": True}
    )
    product_id: UUID | None = Field(description="Id of the product of the Inventory app it came from; none if none.")
    service_id: UUID | None = Field(description="Id of the service of the Services app it came from; none if none.")


class BlockOut(Schema):
    kind: Literal["text", "annex", "lines"] = Field(
        description="text (a titled text), annex (a text on a new page) or lines (the place of the lines and the "
        "totals).",
        json_schema_extra={"choices_of": "block_kind"},
    )
    title: str = Field("", description="Its title; may be empty.")
    body: str = Field("", description="Its plain text, with its line breaks.")


def _one_table(blocks: list[BlockIn]) -> list[BlockIn]:
    if sum(block.kind == LINES_MARK for block in blocks) > 1:
        raise ValueError(str(ONE_TABLE))
    return blocks


Blocks = Annotated[list[BlockIn], AfterValidator(_one_table)]


def stored_blocks(blocks: list[BlockIn]) -> list[dict]:
    """The blocks as a document keeps them: with the mark of the table, first when none was sent; none at all when
    there is no free block."""
    kept = [{"kind": LINES_MARK} if block.kind == LINES_MARK else block.model_dump() for block in blocks]
    if not any(block["kind"] in ("text", ANNEX) for block in kept):
        return []
    if not any(block["kind"] == LINES_MARK for block in kept):
        kept.insert(0, {"kind": LINES_MARK})
    return kept


def _rows_that_fit(lines: Any) -> Any:
    """``lines`` as sent, unless they are too many: said before the list's own limit, which counts «items»."""
    if isinstance(lines, list) and len(lines) > MAX_ROWS:
        raise ValueError(str(TOO_MANY_ROWS % {"most": MAX_ROWS, "rows": len(lines)}))
    return lines


def _an_item(lines: list) -> list:
    if not any(line.kind == LineKind.ITEM for line in lines):
        raise ValueError(str(NO_ITEM))
    return lines


def with_an_item(line: type):
    """The rows of a table, 1 to ``MAX_ROWS``, at least one of them an item."""
    return Annotated[list[line], AfterValidator(_an_item), BeforeValidator(_rows_that_fit)]


def complete_item(line, *needed: str):
    """``line`` when it is a section, a note or an item with every field in ``needed``; else the refusal of the first
    one it lacks."""
    if line.kind != LineKind.ITEM:
        return line
    for name in needed:
        if getattr(line, name) is None:
            raise _refused(type(line).__name__, name, str(ITEM_NEEDS), None)
    return line
