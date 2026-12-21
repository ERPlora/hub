"""Input and output schemas of the expense app's operations (OpenAPI, live params, the assistant's tools, 422 per field).

Every amount is in cents, as Invoicing's.
"""

import datetime as dt
from decimal import Decimal
from typing import Annotated, Generic, Literal, TypeVar
from uuid import UUID

from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import AfterValidator, StringConstraints

from apps.invoice.schemas.revenue import Period
from base.schemas.assistant import IN_OWN_WORDS, names
from base.schemas.files import FILE_UPLOAD_BASE64_MAX, FilePreview
from base.schemas.people import MailRecipientOut
from base.sensitive import BUSINESS_TOTALS

T = TypeVar("T")

Status = Literal["reading", "to_review", "confirmed"]
Kind = Literal["invoice", "receipt"]
CategoryName = Literal[
    "goods", "supplies", "rent", "services", "repairs", "insurance", "marketing", "transport", "bank_fees", "other"
]
Failure = Literal["quota", "unsupported", "too_large", "unreadable", "unavailable", ""]
SupplierName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]

MONEY = {"money": True}
TOTALS = {"money": True, **BUSINESS_TOTALS}
#: What the assistant's card calls the records a write acts on, as the screens call them.
T_EXPENSE = gettext_noop("Expense")
T_SUPPLIER = gettext_noop("Supplier")
AN_EXPENSE = names("expense.expense.get", name=("supplier_name", "file_name"))
A_SUPPLIER = names("expense.supplier.get")


def money(description: str, default: object = ...) -> object:
    return Field(default, description=description, json_schema_extra=MONEY)


def total(description: str) -> object:
    return Field(description=description, json_schema_extra=TOTALS)


class PageIn(Schema):
    limit: int = Field(50, ge=1, le=100)
    offset: int = Field(0, ge=0)


class Page(Schema, Generic[T]):
    rows: list[T]
    total: int
    limit: int
    offset: int


# ── Expenses ───────────────────────────────────────────────────────────────────────────────────────────────────────


class ExpenseRefIn(Schema):
    id: UUID = Field(title=T_EXPENSE, json_schema_extra=AN_EXPENSE)


class ExpenseFiltersIn(Schema):
    """The list's search and filters without its status: what its figures add up."""

    search: str | None = Field(None, max_length=120, description="A piece of the supplier's name, tax ID or number.")
    kind: Kind | None = None
    category: CategoryName | None = None
    paid: bool | None = None
    supplier_id: UUID | None = Field(None, title=T_SUPPLIER, json_schema_extra=A_SUPPLIER)
    date_from: dt.date | None = Field(None, description="Issued on or after this day.")
    date_to: dt.date | None = Field(None, description="Issued on or before this day.")
    no_data: bool | None = Field(None, description="True: only the documents read with no invoice datum found; false: the others.")


class ExpenseListIn(ExpenseFiltersIn, PageIn):
    status: Literal["reading", "to_review", "confirmed", "unpaid", "overdue"] | None = Field(
        None,
        description="`reading`, `to_review` or `confirmed`; or `unpaid`, the confirmed ones still to pay, of any date, "
        "and `overdue`, those of them past their due date.",
    )
    sort: Literal["created_at", "supplier_name", "number", "issue_date", "total", "status", "paid"] = Field(
        "created_at", description="Column to sort by; created_at is when it arrived."
    )
    dir: Literal["asc", "desc"] = Field("desc", description="Sort direction.")


class TaxLineIn(Schema):
    base: int = money("The taxable base, in cents.")
    rate: Decimal = Field(ge=0, le=100, max_digits=5, decimal_places=2, description="The VAT rate, in percent.")
    tax: int = money("The VAT of the base, in cents, as the document says it.")


class TaxLineOut(TaxLineIn):
    pass


class ExpenseFields(Schema):
    """The data of an expense a person or the reading gives; what is left out stays as it is."""

    kind: Kind | None = Field(None, description="`invoice` (a full invoice) or `receipt` (a till receipt).")
    supplier_name: str | None = Field(None, max_length=200)
    supplier_tax_id: str | None = Field(None, max_length=32, description="The supplier's tax ID, as printed.")
    number: str | None = Field(None, max_length=60, description="The supplier's invoice number, with its series.")
    issue_date: dt.date | None = None
    vat_breakdown: list[TaxLineIn] | None = Field(
        None, max_length=10, title=gettext_noop("VAT breakdown"), description="One row per VAT rate."
    )
    withholding_rate: Decimal | None = Field(None, ge=0, le=100, max_digits=5, decimal_places=2)
    withholding_amount: int | None = money("The income tax withheld, in cents.", None)
    total: int | None = money("What is to be paid, in cents; with tax lines, it is worked out from them.", None)
    category: CategoryName | None = None
    paid: bool | None = None
    due_date: dt.date | None = None


class Proposal(ExpenseFields):
    """What a reading proposes, already checked: a datum it could not read is left out."""

    currency: str | None = Field(None, pattern=r"^[A-Z]{3}$", description="The ISO 4217 code of the document's currency.")


class ExpensePatchIn(ExpenseRefIn, ExpenseFields):
    """The expense by its id; only the data sent change, and a date or a rate sent empty is cleared."""


class ExpenseUploadIn(Schema):
    name: str = Field(min_length=1, max_length=255, description="The file's name, as it was on the device.")
    content_base64: str = Field(min_length=1, max_length=FILE_UPLOAD_BASE64_MAX)


class ConfirmIn(ExpenseRefIn):
    other_invoice: bool = Field(
        False,
        title=gettext_noop("It's another invoice"),
        description="True when the person said it is not a duplicate of a similar one.",
    )


class SupplierRefOut(Schema):
    id: UUID
    name: str
    tax_id: str


class DuplicateOut(Schema):
    id: UUID
    status: Status
    supplier_name: str
    number: str
    issue_date: dt.date | None
    total: int = money("In cents.")


class DocumentOut(Schema):
    name: str
    content_type: str
    size: int = Field(description="Bytes.")


class ExpenseRowOut(Schema):
    id: UUID
    title: str = Field(description="How its list names it: its supplier, else the document's file.")
    status: Status
    kind: Kind
    supplier_name: str
    supplier_tax_id: str
    number: str
    issue_date: dt.date | None
    base: int = money("In cents: the bases of its VAT lines, added up.")
    vat: int = money("In cents: the VAT of its VAT lines, added up.")
    total: int = money("In cents.")
    category: CategoryName | Literal[""]
    paid: bool
    due_date: dt.date | None
    registry_year: int | None
    registry_number: int | None
    registry: str = Field(description="Its register entry as year-number (2027-1); empty until it is confirmed.")
    reading_failure: Failure
    possible_duplicate: bool
    no_data: bool = Field(description="Read without a failure and no invoice datum found in the document.")
    file_name: str
    created_at: dt.datetime
    updated_at: dt.datetime


class PaidInBankOut(Schema):
    date: dt.date
    description: str


class ExpenseOut(ExpenseRowOut):
    supplier: SupplierRefOut | None
    vat_breakdown: list[TaxLineOut]
    withholding_rate: Decimal | None
    withholding_amount: int = money("In cents.")
    duplicates: list[DuplicateOut]
    document: DocumentOut
    confirmed_at: dt.datetime | None
    bank_charge: PaidInBankOut | None = Field(None, description="The charge of the bank statement it goes with, if any.")
    document_currency: str = Field(
        description="The document's currency when it is not the business's: its amounts are written in the business's."
    )


ExpensePage = Page[ExpenseRowOut]


class ExpenseFileIn(ExpenseRefIn):
    inline: bool = Field(False, description="Shown in the page rather than downloaded, when its type can be shown.")


class ExpenseFileOut(DocumentOut):
    #: How the page shows it, as Files does: «image», «pdf»… or «» when it is downloaded.
    preview: FilePreview
    #: Where the document is kept in the business's file store.
    key: str


class ExpenseUploadOut(Schema):
    expense: ExpenseOut
    #: The same file was already an expense: that one is given, and nothing new was made.
    existing: bool


class DiscardedOut(Schema):
    id: UUID


# ── Suppliers ──────────────────────────────────────────────────────────────────────────────────────────────────────


class SupplierRefIn(Schema):
    id: UUID = Field(title=T_SUPPLIER, json_schema_extra=A_SUPPLIER)


class SupplierListIn(PageIn):
    search: str | None = Field(None, max_length=120, description="A piece of the name or the tax ID.")
    sort: Literal["name", "tax_id", "expense_count"] = Field("name", description="Column to sort by.")
    dir: Literal["asc", "desc"] = Field("asc", description="Sort direction.")


class SupplierPatchIn(SupplierRefIn):
    name: SupplierName | None = None
    tax_id: str | None = Field(None, max_length=32)


class SupplierOut(Schema):
    id: UUID
    name: str
    tax_id: str
    expense_count: int
    created_at: dt.datetime
    updated_at: dt.datetime


SupplierPage = Page[SupplierOut]


# ── Balance ────────────────────────────────────────────────────────────────────────────────────────────────────────


#: What the balance's period is, for its input and its answers.
PERIOD = (
    "The period, on the business's calendar and by each document's issue date: this_month, last_month, this_quarter "
    "or this_year (this month by default), or a given month as YYYY-MM (2026-03), quarter as YYYY-Q1 to YYYY-Q4 "
    "(2026-Q1), half-year as YYYY-H1 or YYYY-H2 (2026-H1, the first half) or year as YYYY (2025), also past ones, or any "
    "range of dates as YYYY-MM-DD/YYYY-MM-DD (2025-07-01/2026-06-30, both days included)."
)


class BalanceIn(Schema):
    period: Period = Field("this_month", description=PERIOD)


class BalanceOut(Schema):
    period: Period = Field(description=PERIOD)
    date_from: dt.date
    date_to: dt.date
    income: int | None = total("What was invoiced, without VAT, in cents.")
    expenses: int | None = total("The confirmed expenses, without the VAT that is deducted, in cents.")
    result: int | None = total("Income less expenses, in cents.")
    vat_output: int | None = total("The VAT charged on what was invoiced, in cents.")
    vat_input: int | None = total("The VAT of the confirmed invoices received, in cents.")
    vat_due: int | None = total("Output VAT less input VAT when it is more, an estimate of the VAT to pay, in cents; else 0.")
    vat_to_offset: int | None = total("Input VAT less output VAT when it is more, the VAT left to offset, in cents; else 0.")
    payable: int | None = total("What the confirmed unpaid expenses add up to, of any date, in cents.")
    payable_count: int
    expense_count: int


class CategoryAmountOut(Schema):
    category: CategoryName | Literal[""]
    amount: int | None = total("In cents.")
    count: int


class DueOut(Schema):
    id: UUID
    supplier_name: str
    number: str
    due_date: dt.date
    total: int | None = total("In cents.")
    overdue: bool


class MonthAmountOut(Schema):
    month: dt.date = Field(description="The first day of the month.")
    amount: int | None = total("In cents.")


class SupplierAmountOut(Schema):
    id: UUID
    name: str
    amount: int | None = total("In cents.")
    count: int


class BreakdownOut(Schema):
    period: Period = Field(description=PERIOD)
    date_from: dt.date
    date_to: dt.date
    categories: list[CategoryAmountOut]
    upcoming: list[DueOut]
    months: list[MonthAmountOut] = Field(description="The twelve months up to the period's last one, oldest first.")
    suppliers: list[SupplierAmountOut] = Field(description="The suppliers the period spent most on, most first.")


class PayableOut(Schema):
    payable: int | None = total("What the confirmed unpaid expenses add up to, of any date, in cents.")
    payable_count: int
    upcoming: list[DueOut] = Field(description="The next due dates of the unpaid expenses, overdue first.")


# ── Files ──────────────────────────────────────────────────────────────────────────────────────────────────────────


class FolderIn(Schema):
    folder: str = Field("", max_length=100, description="A folder of the expenses' documents, «2026/invoices».")


class FolderNodeOut(Schema):
    path: str
    name: str
    children: list["FolderNodeOut"]


FolderNodeOut.model_rebuild()


class ReadOut(Schema):
    """The read that gives a document's bytes, and what it takes."""

    operation: str
    params: dict[str, str]


class FolderFileOut(Schema):
    path: str
    name: str
    size: int = Field(description="Bytes.")
    modified: dt.datetime | None
    content_type: str
    preview: FilePreview
    #: The screen that shows the record the document belongs to.
    opens: str
    read: ReadOut


class FolderOut(Schema):
    folders: list[FolderNodeOut]
    files: list[FolderFileOut]


# ── Reading ────────────────────────────────────────────────────────────────────────────────────────────────────────


class ReadingRecordIn(Schema):
    id: UUID
    proposal: Proposal | None = None
    failure: Failure = ""
    #: The assistant said waiting may mend it: the reading is sent again later, while it has tries left.
    retriable: bool = False


class NothingIn(Schema):
    pass


class CountOut(Schema):
    count: int


# ── Settings and the sending to the accountant ─────────────────────────────────────────────────────────────────────

Every = Literal["month", "quarter"]
EmailStatus = Literal["queued", "sending", "sent", "failed"]
#: Why an email to the accountant did not go: the address takes no mail, the mail server did not answer, the business has
#: no owner's email for the replies, the listing could not be made, it stopped while it was being sent, or the address is
#: no longer anyone's of the business.
EmailFailure = Literal["refused", "unavailable", "no_reply", "not_built", "unconfirmed", "not_a_member", ""]
#: Django's own words, so its translations come with them.
INVALID_EMAIL = _("Enter a valid email address.")


def _email(value: str) -> str:
    try:
        validate_email(value)
    except DjangoValidationError:
        raise ValueError(str(INVALID_EMAIL)) from None
    return value


Email = Annotated[str, StringConstraints(strip_whitespace=True, max_length=254), AfterValidator(_email)]


class SettingsPatchIn(Schema):
    send_enabled: bool | None = Field(None, description="Email the accountant each period's listing of expenses.")
    send_to: list[Email] | None = Field(
        None,
        description="The emails the listing goes to: people of the business, the recipients its settings give.",
        json_schema_extra=IN_OWN_WORDS,
    )
    send_every: Every | None = Field(None, description="Every month or every quarter, on the 1st after it ends.")
    remind_enabled: bool | None = Field(None, description="Show in the bell the unpaid expenses falling due.")
    remind_days: int | None = Field(None, ge=0, le=32767, description="How many days before the due date.")


class NextSendOut(Schema):
    on: dt.date
    period_from: dt.date
    period_to: dt.date


class PeriodEmailOut(Schema):
    to_address: str
    status: EmailStatus
    failure: EmailFailure


class LastSendOut(Schema):
    period_from: dt.date
    period_to: dt.date
    emails: list[PeriodEmailOut]


class DueCountOut(CountOut):
    overdue: int = Field(description="Of them, how many are past their due date.")
    earliest: dt.date | None = Field(description="The oldest due date among them.")


class SettingsOut(Schema):
    send_enabled: bool
    send_to: list[str]
    send_every: Every
    remind_enabled: bool
    remind_days: int
    updated_at: dt.datetime | None = Field(description="None while the factory values apply.")
    next_send: NextSendOut | None = Field(description="When the next listing goes, and of which period.")
    last_send: LastSendOut | None = Field(description="The latest period sent, and how each of its emails ended.")
    due: DueCountOut | None = Field(description="With the reminder on, the unpaid expenses it reminds of now.")
    recipients: list[MailRecipientOut] = Field(description="Whom the reader may choose for send_to.")


class PeriodEmailRefIn(Schema):
    id: UUID


class PeriodEmailClaimOut(Schema):
    claimed: bool
    to: str = ""
    period_from: dt.date | None = None
    period_to: dt.date | None = None


class PeriodEmailRecordIn(PeriodEmailRefIn):
    failure: EmailFailure = ""


class PeriodEmailRecordOut(Schema):
    status: EmailStatus | None


class SendDueOut(Schema):
    queued: int = Field(description="Emails of the period just made.")
    resumed: int = Field(description="Emails nobody took, handed over again.")
    unconfirmed: int = Field(description="Emails stopped while they were sent, kept as not confirmed.")
