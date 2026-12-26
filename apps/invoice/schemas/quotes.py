"""Schemas of the quotes: making and changing one, naming one, the list and what a quote reads as."""

import datetime as dt
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import BeforeValidator, model_validator

from apps.invoice.line_kinds import LineKind
from apps.invoice.models_quote import NAME_MAX_LENGTH, NUMBER_MAX_LENGTH, Quote
from apps.invoice.schemas.blocks import (
    BLOCKS,
    CONTACT,
    KIND,
    MAX_BLOCKS,
    MAX_ROWS,
    BlockOut,
    Blocks,
    DocumentLineOut,
    Kind,
    ProductIn,
    ServiceIn,
    TaxCategoryIn,
    complete_item,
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
from apps.invoice.schemas.document_templates import (
    A_TEMPLATE,
    A_TEMPLATE_TITLE,
    TEMPLATE_ID,
    ShownTemplate,
    StartingBlocks,
    StartingTemplate,
)
from apps.invoice.schemas.invoices import ManualTermsIn
from base.attempt_key import AttemptIn
from base.schemas.assistant import IN_OWN_WORDS, names
from base.who_acted import says_platform

NAME_REQUIRED = _("Enter the customer's name or choose their card.")
WHICH_QUOTE = _("Say which quote: its id or its number.")
A_QUOTE = names("invoice.quote.get", by="quote_id", name=("number",))
#: A quote said by its number and the customer a quote is made out to, read as the write will find them.
A_QUOTE_SAID = {"name_of": "quote_id", **names("invoice.quote.find", by="number", as_said=True, unless=("quote_id",))}
A_QUOTE_CUSTOMER_SAID = names("invoice.quote.customer", by="customer", as_said=True, unless=("customer_id",))
#: The days a quote and its counter may be dated in (a counter numbers one year, 2000 to 2999).
FIRST_DAY, LAST_DAY = dt.date(2000, 1, 1), dt.date(2999, 12, 31)
Status = Literal[*Quote.Status.values]
StatusFilter = Literal[*Quote.Status.values, "expired"]


class QuoteLineIn(Schema):
    kind: Kind = Field(LineKind.ITEM, description=KIND)
    description: _text(255, min_length=1) = Field(description="What is quoted.", json_schema_extra=IN_OWN_WORDS)
    quantity: Decimal | None = Field(
        None, gt=0, max_digits=15, decimal_places=3, description="Quantity, up to three decimals."
    )
    unit_price: int | None = Field(
        None,
        ge=0,
        le=MAX_AMOUNT,
        description="Unit price WITHOUT tax, in cents.",
        json_schema_extra={"money": True},
    )
    tax_category_key: TaxCategoryIn = None
    tax_rate: Decimal | None = Field(
        None,
        ge=0,
        le=100,
        max_digits=5,
        decimal_places=2,
        description="Tax % of the line when it has no tax category, of the business's territory (VAT, IGIC or IPSI), "
        "such as 21, 10 or 4.",
    )
    product_id: ProductIn = None
    service_id: ServiceIn = None

    @model_validator(mode="after")
    def _priced(self):
        complete_item(self, "quantity", "unit_price")
        return self if self.tax_category_key else complete_item(self, "tax_rate")


class QuoteRefIn(Schema):
    """A quote, by its id or its number."""

    quote_id: UUID | None = Field(None, description="Id of the quote.", json_schema_extra=A_QUOTE)
    number: Annotated[_text(NUMBER_MAX_LENGTH) | None, BeforeValidator(_blank_to_none)] = Field(
        None,
        description="Number of the quote as printed, such as PRE-2026-000001. Either this or quote_id.",
        json_schema_extra=A_QUOTE_SAID,
    )

    @model_validator(mode="after")
    def _one_of_them(self):
        if self.quote_id is None and not self.number:
            raise ValueError(str(WHICH_QUOTE))
        return self


class QuoteCustomerIn(Schema):
    customer_id: UUID | None = Field(None, description=CUSTOMER_ID, json_schema_extra=A_CUSTOMER)
    customer: Annotated[_text(200) | None, BeforeValidator(_blank_to_none)] = Field(
        None, description=CUSTOMER_REF, json_schema_extra=A_QUOTE_CUSTOMER_SAID
    )


class QuoteCreateIn(AttemptIn, QuoteCustomerIn):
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
    customer_contact: _text(NAME_MAX_LENGTH) = Field("", description=CONTACT, json_schema_extra=IN_OWN_WORDS)
    template_id: StartingTemplate = None
    notes: _text(2000) | None = Field(
        None, description="Free notes printed on the quote; leave it out for its template's footer note."
    )
    lines: with_an_item(QuoteLineIn) = Field(
        min_length=1,
        max_length=MAX_ROWS,
        title=gettext_noop("Lines"),
        description="The rows, 1 to 100, at least one an item.",
    )
    blocks: StartingBlocks = None

    @model_validator(mode="after")
    def _someone(self):
        if not self.customer_name and self.customer_id is None and not self.customer:
            raise _refused(type(self).__name__, "customer_name", str(NAME_REQUIRED), self.customer_name)
        return self


class QuoteUpdateIn(QuoteRefIn, QuoteCustomerIn):
    """What changes of a draft or pending quote: only what is sent."""

    customer_id: UUID | Literal[""] | None = Field(
        None,
        description=CUSTOMER_ID + " An empty text unlinks the card it has and keeps its name; leave it out to keep it.",
        json_schema_extra=A_CUSTOMER,
    )
    customer_name: _text(NAME_MAX_LENGTH, min_length=1) | None = Field(
        None, description="Customer's name or company name.", json_schema_extra=IN_OWN_WORDS
    )
    date: dt.date | None = Field(None, ge=FIRST_DAY, le=LAST_DAY, description="The quote's date (YYYY-MM-DD).")
    valid_until: Annotated[dt.date, Field(ge=FIRST_DAY, le=LAST_DAY)] | Literal[""] | None = Field(
        None,
        description="Last day it is valid (YYYY-MM-DD), never before its date. An empty text makes it 30 days after "
        "its date; leave it out to keep it.",
    )
    customer_contact: _text(NAME_MAX_LENGTH) | None = Field(
        None, description=CONTACT + " Empty removes it.", json_schema_extra=IN_OWN_WORDS
    )
    notes: _text(2000) | None = Field(None, description="Free notes printed on the quote; empty removes them.")
    lines: with_an_item(QuoteLineIn) | None = Field(
        None,
        min_length=1,
        max_length=MAX_ROWS,
        title=gettext_noop("Lines"),
        description="All its rows, 1 to 100, at least one an item: the rows given replace the ones it had.",
    )
    blocks: Blocks | None = Field(
        None, max_length=MAX_BLOCKS, description=BLOCKS + " The blocks given replace the ones it had."
    )
    template_id: UUID | None = Field(
        None,
        title=A_TEMPLATE_TITLE,
        description=TEMPLATE_ID + " The template whose logo and colour it will show; its blocks and texts stay. "
        "Leave it out to keep it.",
        json_schema_extra=A_TEMPLATE,
    )


class QuoteDecisionIn(QuoteRefIn):
    """A draft or pending quote the customer answered, or a draft sent to them."""


class ConvertLineIn(QuoteLineIn):
    quote_position: int | None = Field(
        None,
        ge=1,
        description="Position of the quote's item this row invoices (the position of a line of invoice.quote.get): "
        "its quantity counts as invoiced on that item. Leave it out on a row of the invoice's own.",
    )


class QuoteConvertIn(AttemptIn, QuoteRefIn, ManualTermsIn):
    """An accepted or partially invoiced quote and what its invoice says: what is left out is the quote's (the rows,
    what is left to invoice of it)."""

    customer_id: UUID | Literal[""] | None = Field(
        None,
        description=CUSTOMER_ID + " An empty text issues it without any card, to the customer written (the quote's name "
        "if none is sent); leave it out to issue it to the quote's card.",
        json_schema_extra=A_CUSTOMER,
    )
    blocks: Blocks | None = Field(
        None,
        max_length=MAX_BLOCKS,
        description="The free blocks the invoice carries, as the quote's blocks says them; leave it out to carry all of "
        "the quote's.",
    )
    customer_contact: _text(NAME_MAX_LENGTH) | None = Field(
        None, description=CONTACT + " Leave it out for the quote's; empty, none.", json_schema_extra=IN_OWN_WORDS
    )
    notes: _text(2000) | None = Field(
        None, description="Free notes printed on the invoice; leave it out for the quote's, empty for none."
    )
    lines: with_an_item(ConvertLineIn) | None = Field(
        None,
        min_length=1,
        max_length=MAX_ROWS,
        title=gettext_noop("Lines"),
        description="The invoice's rows, 1 to 100, at least one an item, each item that invoices one of the quote's "
        "with its quote_position: send them to invoice only part of the quote. Leave it out to invoice what is left: "
        "each item with the quantity not invoiced yet, its sections and their notes.",
    )


class QuoteListIn(PageIn):
    """The quotes, newest first unless sorted otherwise."""

    search: str | None = Field(None, max_length=120, description=SEARCH + " Number or customer's name.")
    status: StatusFilter | None = Field(
        None,
        description="Only those in this status: draft (not sent yet), pending (expired or not), accepted, rejected or "
        "invoiced; or expired: pending once their validity has passed.",
    )
    customer_id: UUID | None = Field(None, description="Only those of this customer card.")
    date_from: dt.date | None = Field(None, description="Dated this day or later (YYYY-MM-DD).")
    date_to: dt.date | None = Field(None, description="Dated this day or earlier (YYYY-MM-DD).")
    sort: Literal["date", "number", "customer_name", "valid_until", "total_amount", "status"] = Field(
        "date", description="Column to sort by."
    )
    dir: Direction = Field("desc", description=DIRECTION)


class QuoteLineOut(DocumentLineOut):
    unit_price: Decimal = Field(description="Unit price WITHOUT tax, in cents with two decimals.")
    invoiced_quantity: Decimal = Field(description="How much of an item its invoices took; 0 on a section or a note.")
    current_tax_rate: Decimal | None = Field(
        description="The VAT rate saving the quote again gives the item: the rule its tax category has now on the quote's "
        "date, which differs from tax_rate when the rule changed since; none for a rate typed by hand, a section, a note "
        "or a category without a rule that day."
    )
    invoice_tax_rate: Decimal | None = Field(
        description="The VAT rate an invoice issued today gives the item: the rule its tax category has today, which "
        "differs from tax_rate when the rule changed since the quote; none for a rate typed by hand, a section, a note or "
        "a category without a rule today."
    )


class QuoteRowOut(DocumentAmountsOut):
    id: UUID
    number: str
    status: Status = Field(description="draft, pending, accepted, rejected, partially_invoiced or invoiced.")
    expired: bool = Field(description="Pending and its validity has passed.")
    shown_status: StatusFilter = Field(description="Its status as the list shows it: expired when it is, else status.")
    date: dt.date
    valid_until: dt.date
    customer_id: UUID | None
    customer_name: str


class QuoteOut(QuoteRowOut):
    customer_contact: str
    notes: str
    lines: list[QuoteLineOut]
    blocks: list[BlockOut]
    decided_at: dt.datetime | None = Field(description="When it was accepted or rejected.")
    decided_by: str = Field(description="Who accepted or rejected it.")
    decided_by_platform: bool = says_platform("decided_by", unsigned=False)
    created_at: dt.datetime
    created_by: str
    created_by_platform: bool = says_platform("created_by")
    invoices: list[DocumentLinkOut] = Field(description="The invoices issued from it, the oldest first.")
    template: ShownTemplate


QuotePage = Page[QuoteRowOut]
