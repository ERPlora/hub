"""Schemas of the quotes: making and changing one, naming one, the list and what a quote reads as."""

import datetime as dt
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import AfterValidator, BeforeValidator, model_validator

from apps.invoice.models_quote import NAME_MAX_LENGTH, NUMBER_MAX_LENGTH, Quote
from apps.invoice.schemas.document_layout import (
    BLOCKS,
    BLOCKS_MAX,
    ATTENTION,
    Blocks,
    AttentionText,
    DocumentLayoutOut,
    RowKindCode,
    RowKindIn,
    with_an_item,
)
from apps.invoice.schemas.fields import (
    A_CUSTOMER,
    CUSTOMER_ID,
    CUSTOMER_REF,
    DIRECTION,
    MAX_AMOUNT,
    SEARCH,
    Direction,
    DocumentAmountsOut,
    DocumentLinkOut,
    Page,
    PageIn,
    _blank_to_none,
    _refused,
    _text,
)
from apps.invoice.schemas.invoices import ManualTermsIn
from base.schemas.assistant import IN_OWN_WORDS, names

NAME_REQUIRED = _("Enter the customer's name or choose their card.")
WHICH_QUOTE = _("Say which quote: its id or its number.")
A_QUOTE = names("invoice.quote.get", by="quote_id", name=("number",))
#: The days a quote and its counter may be dated in (a counter numbers one year, 2000 to 2999).
FIRST_DAY, LAST_DAY = dt.date(2000, 1, 1), dt.date(2999, 12, 31)
Status = Literal[*Quote.Status.values]
StatusFilter = Literal[*Quote.Status.values, "expired"]


class QuoteLineIn(RowKindIn):
    ITEM_NEEDS = FIGURES = ("quantity", "unit_price", "tax_rate")

    description: _text(255) = Field(
        description="What is quoted; a section's title or a note's text.", json_schema_extra=IN_OWN_WORDS
    )
    quantity: Decimal | None = Field(
        None, gt=0, max_digits=15, decimal_places=3, description="Quantity of an item, up to three decimals."
    )
    unit_price: int | None = Field(
        None, ge=0, le=MAX_AMOUNT, description="Unit price of an item WITHOUT tax, in cents.", json_schema_extra={"money": True}
    )
    tax_rate: Decimal | None = Field(
        None,
        ge=0,
        le=100,
        max_digits=5,
        decimal_places=2,
        description="Tax % of an item, of the business's territory (VAT, IGIC or IPSI), such as 21, 10 or 4.",
    )


QuoteLines = Annotated[list[QuoteLineIn], AfterValidator(with_an_item)]
LINES = "The lines in their order, 1 to 100: items, with sections and notes among them; at least one item."


class QuoteRefIn(Schema):
    """A quote, by its id or its number."""

    quote_id: UUID | None = Field(None, description="Id of the quote.", json_schema_extra=A_QUOTE)
    number: Annotated[_text(NUMBER_MAX_LENGTH) | None, BeforeValidator(_blank_to_none)] = Field(
        None,
        description="Number of the quote as printed, such as PRE-2026-000001. Either this or quote_id.",
        json_schema_extra={"name_of": "quote_id"},
    )

    @model_validator(mode="after")
    def _one_of_them(self):
        if self.quote_id is None and not self.number:
            raise ValueError(str(WHICH_QUOTE))
        return self


class QuoteCustomerIn(Schema):
    customer_id: UUID | None = Field(None, description=CUSTOMER_ID, json_schema_extra=A_CUSTOMER)
    customer: Annotated[_text(200) | None, BeforeValidator(_blank_to_none)] = Field(None, description=CUSTOMER_REF)


class QuoteCreateIn(QuoteCustomerIn):
    """A quote: the customer's name (or their card) and free lines; the tax on top of each price, closed once per
    rate."""

    customer_name: _text(NAME_MAX_LENGTH) = Field(
        "", description="Customer's name or company name; without it, the card's.", json_schema_extra=IN_OWN_WORDS
    )
    date: dt.date | None = Field(
        None, ge=FIRST_DAY, le=LAST_DAY, description="The quote's date (YYYY-MM-DD): leave it out for today."
    )
    valid_until: dt.date | None = Field(
        None,
        ge=FIRST_DAY,
        le=LAST_DAY,
        description="Last day it is valid (YYYY-MM-DD), never before its date: leave it out for 30 days after "
        "its date.",
    )
    notes: _text(2000) = Field("", description="Free notes printed on the quote, under its totals.")
    lines: QuoteLines = Field(min_length=1, max_length=100, title=gettext_noop("Lines"), description=LINES)
    blocks: Blocks = Field([], description=BLOCKS)
    attention: AttentionText = Field("", description=ATTENTION)

    @model_validator(mode="after")
    def _someone(self):
        if not self.customer_name and self.customer_id is None and not self.customer:
            raise _refused(type(self).__name__, "customer_name", str(NAME_REQUIRED), self.customer_name)
        return self


class QuoteUpdateIn(QuoteRefIn, QuoteCustomerIn):
    """What changes of a pending quote: only what is sent."""

    customer_id: UUID | Literal[""] | None = Field(
        None,
        description=CUSTOMER_ID + " An empty text unlinks the card it has and keeps its name; leave it out to keep it.",
        json_schema_extra=A_CUSTOMER,
    )
    customer_name: _text(NAME_MAX_LENGTH, min_length=1) | None = Field(
        None, description="Customer's name or company name.", json_schema_extra=IN_OWN_WORDS
    )
    date: dt.date | None = Field(None, ge=FIRST_DAY, le=LAST_DAY, description="The quote's date (YYYY-MM-DD).")
    valid_until: dt.date | None = Field(
        None, ge=FIRST_DAY, le=LAST_DAY, description="Last day it is valid (YYYY-MM-DD), never before its date."
    )
    notes: _text(2000) | None = Field(
        None, description="Free notes printed on the quote, under its totals; empty removes them."
    )
    lines: QuoteLines | None = Field(
        None,
        min_length=1,
        max_length=100,
        title=gettext_noop("Lines"),
        description=LINES + " They replace all the ones it had.",
    )
    blocks: Blocks | None = Field(None, description=BLOCKS + " They replace all the ones it had.")
    attention: AttentionText | None = Field(None, description=ATTENTION + " Empty removes it.")


class QuoteDecisionIn(QuoteRefIn):
    """A pending quote the customer answered."""


class QuoteConvertIn(QuoteRefIn, ManualTermsIn):
    """An accepted quote and what its invoice needs that the quote does not say; the customer, the rows, the attention, the
    notes and the blocks are the quote's unless the customer or the blocks are sent."""

    blocks: list[Annotated[int, Field(ge=1)]] | None = Field(
        None,
        max_length=BLOCKS_MAX,
        description="Positions of the quote's blocks that go to the invoice; leave it out for all of them, and an empty "
        "list for none. The lines and totals always go.",
    )

    customer_id: UUID | Literal[""] | None = Field(
        None,
        description=CUSTOMER_ID + " An empty text issues it without any card, to the customer written (the quote's name "
        "if none); leave it out to issue it to the quote's card.",
        json_schema_extra=A_CUSTOMER,
    )


class QuoteListIn(PageIn):
    """The quotes, newest first unless sorted otherwise."""

    search: str | None = Field(None, max_length=120, description=SEARCH + " Number or customer's name.")
    status: StatusFilter | None = Field(
        None,
        description="Only those in this status: pending (expired or not), accepted, rejected or invoiced; or expired: "
        "pending once their validity has passed.",
    )
    customer_id: UUID | None = Field(None, description="Only those of this customer card.")
    date_from: dt.date | None = Field(None, description="Dated this day or later (YYYY-MM-DD).")
    date_to: dt.date | None = Field(None, description="Dated this day or earlier (YYYY-MM-DD).")
    sort: Literal["date", "number", "customer_name", "valid_until", "total_amount", "status"] = Field(
        "date", description="Column to sort by."
    )
    dir: Direction = Field("desc", description=DIRECTION)


class QuoteLineOut(Schema):
    position: int
    kind: RowKindCode
    description: str
    quantity: Decimal
    unit_price: Decimal = Field(description="Unit price WITHOUT tax, in cents with two decimals.")
    tax_rate: Decimal
    base_amount: int = Field(json_schema_extra={"money": True})
    tax_amount: int = Field(json_schema_extra={"money": True})
    total_amount: int = Field(json_schema_extra={"money": True})
    subtotal: int | None = Field(
        description="A section's: the sum of the bases of its items; none for any other row.", json_schema_extra={"money": True}
    )


class QuoteRowOut(DocumentAmountsOut):
    id: UUID
    number: str
    status: Status = Field(description="pending, accepted, rejected or invoiced.")
    expired: bool = Field(description="Pending and its validity has passed.")
    date: dt.date
    valid_until: dt.date
    customer_id: UUID | None
    customer_name: str


class QuoteOut(QuoteRowOut, DocumentLayoutOut):
    notes: str
    lines: list[QuoteLineOut]
    decided_at: dt.datetime | None = Field(description="When it was accepted or rejected.")
    decided_by: str = Field(description="Who accepted or rejected it.")
    created_at: dt.datetime
    created_by: str
    invoice: DocumentLinkOut | None = Field(description="The invoice it became once invoiced; none until then.")


QuotePage = Page[QuoteRowOut]
