"""Schemas of the invoices: the list, one invoice and its A4 document, the invoice of a sale, a manual invoice, the
full invoice that replaces a ticket, and marking one paid.
"""

import datetime as dt
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import BeforeValidator, ConfigDict, PrivateAttr, model_validator

from apps.invoice.line_kinds import LINE_UNITS, LineKind
from apps.invoice.models import NAME_MAX_LENGTH, SERIES_CODE_MAX_LENGTH, Invoice
from apps.invoice.schemas.blocks import (
    CONTACT,
    KIND,
    MAX_ROWS,
    BlockOut,
    DocumentLineOut,
    Kind,
    ProductIn,
    ServiceIn,
    TaxCategoryIn,
    complete_item,
    with_an_item,
)
from apps.invoice.schemas.document_issuer import DocumentIssuerOut
from apps.invoice.schemas.document_templates import ShownTemplate, StartingBlocks, StartingTemplate
from apps.invoice.schemas.payment_details import InvoicePaymentIn, PaymentDetailsOut
from apps.invoice.schemas.fields import (
    A_SERIES,
    CAN_OPEN,
    CUSTOMER_ID_TYPE,
    DIRECTION,
    MAX_AMOUNT,
    DocumentAmountsOut,
    DocumentLinkOut,
    EXAMPLE_CUSTOMER_ID,
    EXAMPLE_SERIES_ID,
    SEARCH,
    Direction,
    InvoiceRefIn,
    InvoiceTypeCode,
    Page,
    PageIn,
    RecipientFieldsIn,
    RecipientIn,
    SaleRefIn,
    _blank_to_none,
    _refused,
    _text,
)
from apps.invoice.withholding import RATES
from apps.tax.choices import OPERATION_CLASSES
from base.attempt_key import AttemptIn
from base.schemas.assistant import A_PAGE, IN_OWN_WORDS
from base.who_acted import says_platform

RATE_OR_CATEGORY = _("Enter the VAT % of the line, or its tax category.")

VerifactuStatus = Literal["sealed", "unavailable", "pending"]
VERIFACTU_STATUS = (
    "What VeriFactu did with the document just issued, in the same transaction: sealed (its registration "
    "record is sealed), unavailable (VeriFactu is not in this business) or pending (it refused now; its "
    "reaction to invoice.invoice.issued seals it later)."
)
#: What the list's status filter takes: the statuses an invoice keeps, and those past their due date.
StatusFilter = Literal[*Invoice.Status.values, "pending", "overdue"]
SourceType = Literal[*Invoice.Source.values]
InvoiceStatus = Literal[*Invoice.Status.values]
#: Its source as it is read: «platform» for one erplora.com issued, whatever source it keeps (``queries.platform_reading``).
ShownSource = Literal[*Invoice.Source.values, "platform"]
Qualification = Literal[*(code for code, _label in OPERATION_CLASSES)]
WithholdingRate = Literal[*RATES]


# ── Inputs: invoices ────────────────────────────────────────────────────────────────────────────


class InvoiceFiltersIn(Schema):
    """The invoice list's search and filters; the export takes the same."""

    search: str | None = Field(
        None, max_length=120, description=SEARCH + " Number, customer's name or tax ID.", examples=["Lema"]
    )
    status: StatusFilter | None = Field(
        None,
        description="Only those in this status: issued (not paid yet, overdue or not), paid or cancelled; pending: still "
        "to be collected (issued and not paid, without rectifying invoices, tickets replaced by a full invoice or what "
        "erplora.com already collected); or overdue: still to be collected once their due date has passed.",
        json_schema_extra={"choices_of": "invoice_shown_status"},
        examples=["pending"],
    )
    invoice_type: InvoiceTypeCode | None = Field(None, description="Only this type: F1, F2, F3 or R1–R5.", examples=["F1"])
    series_code: str | None = Field(
        None, max_length=SERIES_CODE_MAX_LENGTH, description="Only this series code.", examples=["FACT"]
    )
    source_type: SourceType | None = Field(
        None,
        description="Only those born so: sale, manual, substitution, rectification, refund or void.",
        examples=["manual"],
    )
    customer_id: UUID | None = Field(None, description="Only those of this customer card.", examples=[EXAMPLE_CUSTOMER_ID])
    issue_date_from: dt.date | None = Field(
        None, description="Issued on this day or later (YYYY-MM-DD).", examples=["2026-10-01"]
    )
    issue_date_to: dt.date | None = Field(
        None, description="Issued on this day or earlier (YYYY-MM-DD).", examples=["2026-10-31"]
    )
    total_amount_from: int | None = Field(
        None, description="Total of at least this many cents.", json_schema_extra={"money": True}, examples=[10000]
    )
    total_amount_to: int | None = Field(
        None, description="Total of at most this many cents.", json_schema_extra={"money": True}, examples=[50000]
    )


class InvoiceListIn(InvoiceFiltersIn, PageIn):
    """The invoices, newest first unless sorted otherwise."""

    sort: Literal[
        "issued_at",
        "issue_date",
        "number",
        "customer_name",
        "total_amount",
        "status",
        "invoice_type",
        "series_code",
    ] = Field("issued_at", description="Column to sort by.", examples=["issue_date"])
    dir: Direction = Field("desc", description=DIRECTION, examples=["desc"])


class InvoiceGetIn(InvoiceRefIn):
    """One invoice with its lines, breakdown and links."""


class DocumentIn(InvoiceRefIn):
    """The printable document of an invoice."""

    duplicate: bool = Field(
        False, title=gettext_noop("Copy"), description="Mark the paper as a copy (a reprint).", examples=[False]
    )


class BySourceIn(SaleRefIn):
    """The invoice in force of a sale (its full invoice if its ticket was replaced)."""


class LineDefaultsIn(Schema):
    """What a line of a manual invoice starts with when its rate is typed."""


class LineDefaultsOut(Schema):
    """The tax a typed rate is declared with is the business territory's, which Taxes publishes
    (``tax.settings.get``'s ``tax_kind``): this operation does not repeat it."""

    tax_rate: Decimal | None = Field(
        description="The territory's general rate, %, from its own rule in Taxes; none when the territory has no "
        "rule of that tax.", examples=["21.00"]
    )


LINE_UNIT = "The unit its quantity is counted in and its price is for («kg»); empty for a count of units."
LineUnit = Literal["", *(code for code, _label in LINE_UNITS)]


class ManualLineIn(Schema):
    kind: Kind = Field(LineKind.ITEM, description=KIND, examples=["item"])
    description: _text(255, min_length=1) = Field(
        description="What is invoiced.", json_schema_extra=IN_OWN_WORDS, examples=["Set lunch menu"]
    )
    quantity: Decimal | None = Field(
        None,
        gt=0,
        max_digits=15,
        decimal_places=3,
        description="Quantity, up to three decimals.",
        examples=[12],
    )
    unit: LineUnit = Field("", description=LINE_UNIT, examples=["kg"])
    unit_price: int | None = Field(
        None,
        ge=0,
        le=MAX_AMOUNT,
        description="Unit price WITHOUT VAT, in cents.",
        json_schema_extra={"money": True},
        examples=[1250],
    )
    tax_category_key: TaxCategoryIn = None
    tax_rate: Decimal | None = Field(
        None,
        ge=0,
        le=100,
        max_digits=5,
        decimal_places=2,
        description="VAT % of the line when it has no tax category, such as 21, 10 or 4.",
        examples=[10],
    )
    product_id: ProductIn = None
    service_id: ServiceIn = None

    @model_validator(mode="after")
    def _priced(self):
        complete_item(self, "quantity", "unit_price")
        if self.kind == LineKind.ITEM and self.tax_rate is None and not self.tax_category_key:
            raise _refused(type(self).__name__, "tax_rate", str(RATE_OR_CATEGORY), None)
        return self


class ManualIssueIn(Schema):
    """Where and when a manual invoice is numbered and what its customer withholds: with its rows, what its figures
    depend on."""

    series_id: UUID | None = Field(
        None, description="Id of the series to number it in (F1 or F2, active).", json_schema_extra=A_SERIES,
        examples=[EXAMPLE_SERIES_ID]
    )
    series_code: Annotated[
        _text(SERIES_CODE_MAX_LENGTH) | None, BeforeValidator(_blank_to_none)
    ] = Field(
        None,
        description="Code of the series of its year instead of its id (FACT for invoices, TICKET for tickets). "
        "Without series, the default one, also when its new year is not open yet, else FACT.",
        examples=["FACT"],
    )
    issue_date: dt.date | None = Field(
        None,
        # The first year a series may number.
        ge=dt.date(2000, 1, 1),
        description="The invoice's date (YYYY-MM-DD): leave it out for today. Never a future day, nor one before the "
        "last invoice of its series.",
        examples=["2026-11-14"],
    )
    due_date: dt.date | None = Field(
        None, description="The day it has to be paid by (YYYY-MM-DD), if it says one: never before its date.",
        examples=["2026-12-14"]
    )
    withholding_rate: WithholdingRate | None = Field(
        None,
        description="IRPF the customer withholds, % of the taxable base, if any: 15, 7, 1 or 19. It only takes from what is "
        "collected. Never on a ticket.",
        examples=[15],
    )


class ManualTermsIn(ManualIssueIn, RecipientIn, InvoicePaymentIn):
    """What a manual invoice says besides its lines: its customer, series, dates, payment and withholding."""


ManualLines = Annotated[
    with_an_item(ManualLineIn),
    Field(
        min_length=1,
        max_length=MAX_ROWS,
        title=gettext_noop("Lines"),
        description="The rows, 1 to 100, at least one an item.",
    ),
]


class InvoiceCreateIn(AttemptIn, ManualTermsIn):
    """A manual invoice: VAT on top of each price, closed once per rate."""

    customer_contact: _text(NAME_MAX_LENGTH) = Field(
        "", description=CONTACT, json_schema_extra=IN_OWN_WORDS, examples=["Nuria Lema"]
    )
    template_id: StartingTemplate = None
    notes: _text(2000) | None = Field(
        None, description="Free notes printed on the invoice; leave it out for its template's footer note.",
        examples=["Company lunch for 12 people on 14 November."]
    )
    lines: ManualLines
    blocks: StartingBlocks = None


class FromSaleIn(SaleRefIn, RecipientFieldsIn):
    """The sale charged (also the payload of ``sale.sale.completed``, whose other keys are ignored), with
    the recipient the sale took, read as any other (name: the sale's by default). A tax ID that does not
    check is kept with its refusal (``tax_id_refusal``): only the operation knows whether the sale is a
    ticket, which goes without it, or an invoice, which is refused under that field."""

    model_config = ConfigDict(extra="ignore")
    _tax_id_refusal: tuple[str, str] | None = PrivateAttr(default=None)

    @property
    def tax_id_refusal(self) -> tuple[str, str] | None:
        """``(field, message)`` of the recipient's tax ID that does not check; ``None`` when it does."""
        return self._tax_id_refusal

    def _tax_id_refused(self, field: str, message: str) -> None:
        self._tax_id_refusal = (field, message)


class SubstituteIn(InvoiceRefIn, RecipientIn):
    """The ticket (F2) to replace and the recipient of its full invoice (F3)."""


class MarkPaidIn(InvoiceRefIn):
    """An issued invoice to mark as paid now."""


# ── Outputs ─────────────────────────────────────────────────────────────────────────────────────


class BreakdownOut(Schema):
    tax: str = Field(description="Tax family: vat, igic, ipsi…")
    regime: str = Field(description="AEAT regime key (01 general).")
    qualification: Qualification = Field(
        description="subject, subject_reverse, exempt, not_subject, not_subject_location.",
        json_schema_extra={"choices_of": "tax.operation_class"},
    )
    exempt_reason: str = Field(
        description="AEAT exemption cause (E1…E6) of an exempt key."
    )
    rate: Decimal = Field(description="Main rate, %.")
    surcharge_rate: Decimal = Field(
        description="Equivalence surcharge rate, % (0 = none)."
    )
    base: int = Field(description="Taxable base, cents.", json_schema_extra={"money": True})
    quota: int = Field(description="Quota of the main rate, cents.", json_schema_extra={"money": True})
    surcharge_quota: int = Field(description="Quota of the surcharge, cents.", json_schema_extra={"money": True})


class InvoiceLineOut(DocumentLineOut):
    id: UUID = Field(description="Id of the row.")
    unit: LineUnit = Field(description=LINE_UNIT)
    unit_price: Decimal = Field(
        description="Unit price WITHOUT VAT and before any discount, in cents with two decimals."
    )
    discount_amount: int = Field(
        description="Discount of the line WITHOUT VAT, in cents, with the line's sign (0 = none).", json_schema_extra={"money": True}
    )
    surcharge_rate: Decimal = Field(description="Equivalence surcharge rate of the row, % (0 = none).")


class InvoiceLinkOut(Schema):
    id: UUID = Field(description="Id of the linked invoice.")
    number: str = Field(description="Its number as printed, such as RECT-2026-000003.")
    invoice_type: InvoiceTypeCode = Field(description="Its type: F1, F2 (ticket), F3 or R1–R5.")
    status: InvoiceStatus = Field(description="issued (not paid yet), paid or cancelled (rectified in full).")
    issue_date: dt.date = Field(description="Its issue date (YYYY-MM-DD).")
    total_amount: int = Field(
        description="Its total with tax, in cents; negative on a rectifying invoice.", json_schema_extra={"money": True}
    )
    can_open: bool = Field(description=CAN_OPEN)


class InvoiceRowOut(DocumentAmountsOut):
    id: UUID = Field(description="Id of the invoice.")
    number: str = Field(description="Its number as printed, such as FACT-2026-000045.")
    invoice_type: InvoiceTypeCode = Field(description="F1 invoice, F2 ticket, F3 invoice replacing a ticket, R1–R5 rectifying.")
    series_code: str = Field(description="Code of the series that numbered it (FACT, TICKET, RECT…).")
    year: int = Field(description="Year of the series that numbered it.")
    issue_date: dt.date = Field(description="Its issue date (YYYY-MM-DD).")
    due_date: dt.date | None = Field(description="The day it has to be paid by; none if it does not say one.")
    issued_at: dt.datetime = Field(description="When it was issued: date and time, ISO 8601 with its UTC offset.")
    customer_name: str = Field(description="Recipient's name or company name; empty on a ticket without one.")
    customer_tax_id: str = Field(description="Recipient's tax ID; empty on a ticket without one.")
    status: InvoiceStatus = Field(description="issued (not paid yet), paid or cancelled (rectified in full).")
    source_type: ShownSource = Field(
        description="How it was born: sale, manual, substitution, rectification, refund, void, or platform (issued by "
        "erplora.com).",
        json_schema_extra={"choices_of": "invoice_shown_source"},
    )
    rectifies_id: UUID | None = Field(description="Id of the invoice it rectifies; none if it rectifies none.")
    rectifies_number: str = Field(description="Number of the invoice it rectifies; empty if it rectifies none.")
    substituted: bool = Field(description="A ticket replaced by a full invoice (F3).")
    overdue: bool = Field(description="Issued and not paid, and its due date has passed.")
    shown_status: Literal[*Invoice.Status.values, "overdue"] = Field(
        description="Its status as the list shows it: overdue when it is, else status.",
        json_schema_extra={"choices_of": "invoice_shown_status"},
    )
    can_mark_paid: bool = Field(description="It can be marked paid: an ordinary invoice, issued and not paid yet.")
    can_rectify: bool = Field(
        description="It can be rectified: an ordinary invoice not from erplora.com, not cancelled nor replaced by a "
        "full one."
    )
    can_substitute: bool = Field(
        description="A full invoice (F3) can replace it: a ticket (F2) not from erplora.com, not cancelled, replaced "
        "nor rectified."
    )


class WithholdingOut(Schema):
    """What the customer withholds of a document, and what is left to collect."""

    withholding_rate: Decimal | None = Field(description="IRPF withheld, % of the base; none if nothing is withheld.")
    withholding_amount: int = Field(
        description="IRPF withheld, cents, with the document's sign: it takes from what is collected, never from the total.",
        json_schema_extra={"money": True},
    )
    payable_amount: int = Field(
        description="What is collected: the total without what is withheld, cents.", json_schema_extra={"money": True}
    )


class InvoiceOut(InvoiceRowOut, DocumentIssuerOut, WithholdingOut, PaymentDetailsOut):
    series_id: UUID = Field(description="Id of the series that numbered it.")
    sequence: int = Field(description="Its number within its series and year.")
    operation_date: dt.date = Field(description="Date of the operation invoiced (YYYY-MM-DD).")
    customer_id: UUID | None = Field(description="Id of the recipient's card in Customers; none without one.")
    customer_address: str = Field(description="Recipient's address as printed; empty on a ticket without one.")
    customer_country: str = Field(description="Recipient's country, ISO 3166-1 alpha-2; empty = the business's own.")
    customer_id_type: str = Field(description=CUSTOMER_ID_TYPE)
    description: str = Field(description="The reason of a rectifying invoice, printed on it; empty on any other.")
    customer_contact: str = Field(description="The customer's contact person it is addressed to; empty without one.")
    notes: str = Field(description="Free notes printed on it; empty without them.")
    tax_breakdown: list[BreakdownOut] = Field(description="Base and quotas by tax, regime, qualification and rate.")
    rectification_kind: str = Field(description="I: by differences; S: by substitution; empty if not rectifying.")
    sale_id: UUID | None = Field(description="Id of the sale (Sales) it comes from; none for any other.")
    sale_number: str = Field(description="Number of the sale it comes from, as its ticket prints it; else empty.")
    refund_id: UUID | None = Field(description="Id of the refund (Sales) it rectifies; none for any other.")
    rectifies: InvoiceLinkOut | None = Field(description="The invoice it rectifies; none if it rectifies none.")
    substitutes: InvoiceLinkOut | None = Field(description="The ticket (F2) it replaces; else none.")
    substituted_by: InvoiceLinkOut | None = Field(description="The full invoice (F3) that replaced it; else none.")
    rectifications: list[InvoiceLinkOut] = Field(description="Its rectifying invoices, the oldest first.")
    quote: DocumentLinkOut | None = Field(description="The quote it was made from; none for any other invoice.")
    template: ShownTemplate
    remaining: int = Field(
        description="What is left of it after its rectifications, cents.", json_schema_extra={"money": True}
    )
    paid_at: dt.datetime | None = Field(description="When it was marked paid, ISO 8601; none while it is not.")
    created_by: str = Field(description="Who issued it; by_platform says whether it was erplora.com.")
    by_platform: bool = says_platform("created_by")
    lines: list[InvoiceLineOut] = Field(description="Its rows in their order: items, sections and notes.")
    blocks: list[BlockOut] = Field(description="Its free blocks in their order (text, annex, lines).")
    verifactu_status: VerifactuStatus | None = Field(
        None, description=VERIFACTU_STATUS + " Only in the answer of the operation that issued it."
    )


class IssueOut(Schema):
    issued: bool = Field(description="A document was issued now.")
    already: bool = Field(
        description="The same request had issued it before: nothing new."
    )
    verifactu_status: VerifactuStatus | None = Field(
        None, description=VERIFACTU_STATUS + " None when nothing was issued now."
    )
    invoice: InvoiceOut | None = Field(
        description="The document; none when there is nothing to issue."
    )


class BySourceOut(Schema):
    found: bool = Field(description="Whether the sale has an invoice in force.")
    invoice: InvoiceOut | None = Field(description="Its document in force; none while it has none.")
    sale_number: str = Field(description="The sale's number of the day, as its ticket prints it.")


class DocumentOut(Schema):
    invoice_id: UUID = Field(description="Id of the invoice.")
    number: str = Field(description="Its number as printed.")
    html: str = Field(
        description="The A4 document, a whole HTML page in the reader's language.", json_schema_extra=A_PAGE
    )


class PaperOut(Schema):
    """The page Printing queued for the system printer; one no printer takes is not printed (``invoice.no_printer``)."""

    job_id: UUID = Field(description="Its job in the printing queue.")
    printer: str = Field(description="The printer it went to.")
    waits_for_device: bool = Field(
        description="True: queued, but nothing has come out yet, as no device that prints that printer is on now (none "
        "is set up in Printing › Devices, or the ones there gave no news in the last 90 s): it waits in the queue and "
        "prints once one is."
    )


InvoicePage = Page[InvoiceRowOut]
