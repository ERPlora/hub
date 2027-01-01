"""Input and output schemas of the expense app's operations (OpenAPI, live params, the assistant's tools, 422 per field).

Every amount is in cents, as Invoicing's.
"""

import datetime as dt
from decimal import Decimal
from typing import Annotated, Generic, Literal, TypeVar
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict, StringConstraints, field_validator

from apps.invoice.schemas.revenue import Period
from base.schemas.assistant import A_HANDED_FILE, AN_ATTACHED_FILE, names
from base.schemas.custom_fields import CustomFieldFiltersIn, CustomFieldsOnRow, CustomFieldValueOut, FormFieldValues
from base.schemas.files import FILE_UPLOAD_BASE64_MAX, FilePreview
from base.sensitive import BUSINESS_TOTALS

T = TypeVar("T")

Status = Literal["reading", "to_review", "confirmed"]
Kind = Literal["invoice", "receipt"]
CategoryName = Literal[
    "goods", "supplies", "rent", "services", "repairs", "insurance", "marketing", "transport", "bank_fees", "other"
]
ResultIs = Literal["vat_due_taken_off", "vat_to_offset_counted"]
Failure = Literal["quota", "unsupported", "too_large", "unreadable", "unavailable", ""]
SupplierName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]

MONEY = {"money": True}
TOTALS = {"money": True, **BUSINESS_TOTALS}
#: What the assistant's card calls the records a write acts on, as the screens call them.
T_EXPENSE = gettext_noop("Expense")
T_SUPPLIER = gettext_noop("Supplier")
AN_EXPENSE = names("expense.expense.get", name=("supplier_name", "file_name"))
A_SUPPLIER = names("expense.supplier.get")
TO_FILL = _("Fill this in to confirm the expense.")
EXPENSE_ID = "0195f2a4-7c1e-7b3a-9d2e-4f6a8b0c1d2e"
SUPPLIER_ID = "0195e1b0-3a2d-7c44-8e15-2b7d9f0a6c31"
D_STATUS = "`reading`: its document is being read; `to_review`: read, waiting to be checked; `confirmed`: in the register."
D_ISSUED = "The issue date printed on the document, YYYY-MM-DD; none until it is known."
D_DUE = "The day it falls due, YYYY-MM-DD; none when it has none."
D_NUMBER = "The supplier's invoice number, with its series."
D_KIND = "`invoice` (a full invoice) or `receipt` (a till receipt)."
D_CATEGORY = "What it was spent on; empty until it is given."
D_CHANGED = "When it was last changed (ISO 8601, with its offset)."
D_PAGE = "How many rows match, over every page."
D_FIRST = "The period's first day, YYYY-MM-DD."
D_LAST = "The period's last day, YYYY-MM-DD, included."


def money(description: str, default: object = ...) -> object:
    return Field(default, description=description, json_schema_extra=MONEY)


def total(description: str) -> object:
    return Field(description=description, json_schema_extra=TOTALS)


class PageIn(Schema):
    limit: int = Field(50, ge=1, le=100, description="Rows per page, 50 by default and 100 at most.", examples=[20])
    offset: int = Field(0, ge=0, description="Rows skipped before the page: 0 for the first one.", examples=[0])


class Page(Schema, Generic[T]):
    rows: list[T] = Field(description="The rows of the page.")
    total: int = Field(description=D_PAGE)
    limit: int = Field(description="The rows per page asked for.")
    offset: int = Field(description="The rows skipped before the page.")


# ── Expenses ───────────────────────────────────────────────────────────────────────────────────────────────────────


class ExpenseRefIn(Schema):
    id: UUID = Field(title=T_EXPENSE, description="The expense's id.", examples=[EXPENSE_ID], json_schema_extra=AN_EXPENSE)


class ExpenseFiltersIn(Schema):
    """The list's search and filters without its status: what its figures add up."""

    search: str | None = Field(
        None, max_length=120, description="A piece of the supplier's name, tax ID or number.", examples=["Makro"]
    )
    kind: Kind | None = Field(None, description="Only the invoices or only the receipts.", examples=["invoice"])
    category: CategoryName | None = Field(None, description="Only the expenses of this category.", examples=["goods"])
    paid: bool | None = Field(None, description="True: only the paid ones; false: only those still to pay.")
    supplier_id: UUID | None = Field(
        None, title=T_SUPPLIER, description="Only the expenses of this supplier, by its id.", json_schema_extra=A_SUPPLIER
    )
    date_from: dt.date | None = Field(None, description="Issued on or after this day, YYYY-MM-DD.", examples=["2026-03-01"])
    date_to: dt.date | None = Field(None, description="Issued on or before this day, YYYY-MM-DD.", examples=["2026-03-31"])
    no_data: bool | None = Field(None, description="True: only the documents read with no invoice datum found; false: the others.")


class ExpenseListIn(ExpenseFiltersIn, PageIn):
    status: Literal["reading", "to_review", "confirmed", "unpaid", "overdue"] | None = Field(
        None,
        description="`reading`, `to_review` or `confirmed`; or `unpaid`, the confirmed ones still to pay, of any date, "
        "and `overdue`, those of them past their due date.",
        examples=["to_review"],
    )
    sort: Literal["created_at", "supplier_name", "number", "issue_date", "total", "status", "paid"] = Field(
        "created_at", description="Column to sort by; created_at is when it arrived."
    )
    dir: Literal["asc", "desc"] = Field("desc", description="Sort direction.")


class TaxLineIn(Schema):
    base: int | None = Field(
        description="The taxable base, in cents; left empty (null), the answer asks to fill it in.",
        examples=[10000], json_schema_extra=MONEY,
    )
    rate: Decimal = Field(
        ge=0, le=100, max_digits=5, decimal_places=2, description="The VAT rate, in percent.", examples=["21.00"]
    )
    tax: int | None = Field(
        description="The VAT of the base, in cents, as the document says it; left empty (null), the answer asks to "
        "fill it in.",
        examples=[2100], json_schema_extra=MONEY,
    )

    @field_validator("base", "tax", mode="before")
    @classmethod
    def _given(cls, value):
        # An amount left empty comes as null: what is missing is the amount, not a whole number.
        if value is None:
            raise ValueError(str(TO_FILL))
        return value


class TaxLineOut(TaxLineIn):
    base: int = Field(description="The taxable base, in cents.", examples=[10000], json_schema_extra=MONEY)
    tax: int = Field(
        description="The VAT of the base, in cents, as the document says it.", examples=[2100], json_schema_extra=MONEY
    )


class ExpenseFields(Schema):
    """The data of an expense a person or the reading gives; what is left out stays as it is."""

    kind: Kind | None = Field(None, description=D_KIND, examples=["invoice"])
    supplier_name: str | None = Field(None, max_length=200, description="Who issued it, as printed.", examples=["Makro"])
    supplier_tax_id: str | None = Field(None, max_length=32, description="The supplier's tax ID, as printed.", examples=["B12345678"])
    number: str | None = Field(None, max_length=60, description=D_NUMBER, examples=["F2026-0143"])
    issue_date: dt.date | None = Field(None, description="The issue date printed on it, YYYY-MM-DD.", examples=["2026-03-14"])
    vat_breakdown: list[TaxLineIn] | None = Field(
        None, max_length=10, title=gettext_noop("VAT breakdown"), description="One row per VAT rate.",
        examples=[[{"base": 10000, "rate": "21.00", "tax": 2100}]],
    )
    withholding_rate: Decimal | None = Field(
        None, ge=0, le=100, max_digits=5, decimal_places=2, description="The income tax withheld, in percent."
    )
    withholding_amount: int | None = money("The income tax withheld, in cents.", None)
    total: int | None = Field(
        None, description="What is to be paid, in cents; with tax lines, it is worked out from them.", examples=[12100],
        json_schema_extra=MONEY,
    )
    category: CategoryName | None = Field(None, description="What it was spent on.", examples=["goods"])
    paid: bool | None = Field(None, description="Whether it is paid already.", examples=[False])
    due_date: dt.date | None = Field(None, description="The day it falls due, YYYY-MM-DD.", examples=["2026-04-13"])


class Proposal(ExpenseFields):
    """What a reading proposes, already checked: a datum it could not read is left out."""

    currency: str | None = Field(None, pattern=r"^[A-Z]{3}$", description="The ISO 4217 code of the document's currency.")


class ExpensePatchIn(ExpenseRefIn, ExpenseFields):
    """The expense by its id; only the data sent change, and a date or a rate sent empty is cleared."""


class ExpenseUploadIn(Schema):
    name: str = Field(
        min_length=1, max_length=255, description="The file's name, as it was on the device.", examples=["makro-march.pdf"]
    )
    content_base64: str = Field(
        min_length=1,
        max_length=FILE_UPLOAD_BASE64_MAX,
        title=gettext_noop("File"),
        description="The file in base64, 25 MB at most; from the chat, the name of the one the person attached.",
        json_schema_extra=AN_ATTACHED_FILE,
    )


class ConfirmIn(ExpenseRefIn):
    other_invoice: bool = Field(
        False,
        title=gettext_noop("It's another invoice"),
        description="True when the person said it is not a duplicate of a similar one.",
        examples=[False],
    )


class SupplierRefOut(Schema):
    id: UUID = Field(description="The supplier's id.")
    name: str = Field(description="The supplier's name.")
    tax_id: str = Field(description="The supplier's tax ID; empty when it has none.")


class DuplicateOut(Schema):
    id: UUID = Field(description="The id of the expense it may repeat.")
    status: Status = Field(description=D_STATUS)
    supplier_name: str = Field(description="Who issued it.")
    number: str = Field(description=D_NUMBER)
    issue_date: dt.date | None = Field(description=D_ISSUED)
    total: int = money("In cents.")


class DocumentOut(Schema):
    name: str = Field(description="The document's file name, as it was uploaded.")
    content_type: str = Field(description="Its media type: «application/pdf», «image/jpeg»…")
    size: int = Field(description="Bytes.")


class ExpenseRowOut(Schema):
    id: UUID = Field(description="The expense's id.")
    title: str = Field(description="How its list names it: its supplier, else the document's file.")
    status: Status = Field(description=D_STATUS)
    kind: Kind = Field(description=D_KIND)
    supplier_name: str = Field(description="Who issued it, as printed; empty until it is read.")
    supplier_tax_id: str = Field(description="The supplier's tax ID, as printed.")
    number: str = Field(description=D_NUMBER)
    issue_date: dt.date | None = Field(description=D_ISSUED)
    base: int = money("In cents: the bases of its VAT lines, added up.")
    vat: int = money("In cents: the VAT of its VAT lines, added up.")
    total: int = money("In cents.")
    category: CategoryName | Literal[""] = Field(description=D_CATEGORY)
    paid: bool = Field(description="Whether it is paid.")
    due_date: dt.date | None = Field(description=D_DUE)
    registry_year: int | None = Field(description="The year of its register entry; none until it is confirmed.")
    registry_number: int | None = Field(description="Its number in that year's register; none until it is confirmed.")
    registry: str = Field(description="Its register entry as year-number (2027-1); empty until it is confirmed.")
    reading_failure: Failure = Field(
        description="Why its document was not read: `quota` (the month's readings used up), `unsupported` (not a PDF or "
        "an image), `too_large`, `unreadable` (damaged, or nothing read), `unavailable` (no answer); empty when it was."
    )
    possible_duplicate: bool = Field(description="True when it looks like another expense already there.")
    no_data: bool = Field(description="Read without a failure and no invoice datum found in the document.")
    file_name: str = Field(description="The name of its document's file, as it was uploaded.")
    created_at: dt.datetime = Field(description="When it arrived (ISO 8601, with its offset).")
    updated_at: dt.datetime = Field(description=D_CHANGED)


class PaidInBankOut(Schema):
    date: dt.date = Field(description="The day of the bank charge, YYYY-MM-DD.")
    description: str = Field(description="What the bank statement says of the charge.")


class ExpenseOut(ExpenseRowOut):
    supplier: SupplierRefOut | None = Field(description="The supplier's card, once it is filed.")
    vat_breakdown: list[TaxLineOut] = Field(description="One row per VAT rate: its base, rate and VAT, in cents.")
    withholding_rate: Decimal | None = Field(description="The income tax withheld, in percent; none without withholding.")
    withholding_amount: int = money("In cents.")
    duplicates: list[DuplicateOut] = Field(description="The expenses already there it may repeat.")
    document: DocumentOut = Field(description="The PDF or photo it was read from.")
    confirmed_at: dt.datetime | None = Field(description="When it was confirmed (ISO 8601, with its offset); none before.")
    bank_charge: PaidInBankOut | None = Field(None, description="The charge of the bank statement it goes with, if any.")
    document_currency: str = Field(
        description="The document's currency when it is not the business's: its amounts are written in the business's."
    )


ExpensePage = Page[ExpenseRowOut]


class ExpenseFileIn(ExpenseRefIn):
    inline: bool = Field(False, description="Shown in the page rather than downloaded, when its type can be shown.")
    content: bool = Field(True, description="Whether the answer carries the document itself; false, only for the page that streams it.")


class ExpenseFileOut(DocumentOut):
    preview: FilePreview = Field(description="How the page shows it, as Files does: «image», «pdf»… or «» when it is downloaded.")
    key: str = Field(description="Where the document is kept in the business's file store.")
    filename: str = Field(description="The name it is downloaded with.")
    content_base64: str = Field(description="The document, in base64.", json_schema_extra=A_HANDED_FILE)


class ExpenseUploadOut(Schema):
    expense: ExpenseOut
    existing: bool = Field(description="True when the same file was an expense already: that one is given, nothing new.")


class DiscardedOut(Schema):
    id: UUID = Field(description="The id of the expense deleted.")


# ── Suppliers ──────────────────────────────────────────────────────────────────────────────────────────────────────


class SupplierRefIn(Schema):
    id: UUID = Field(title=T_SUPPLIER, description="The supplier's id.", examples=[SUPPLIER_ID], json_schema_extra=A_SUPPLIER)


class SupplierListIn(PageIn, CustomFieldFiltersIn):
    search: str | None = Field(
        None, max_length=120, description="A piece of the name, the tax ID or a text custom field.", examples=["Iberdrola"]
    )
    sort: Literal["name", "tax_id", "expense_count"] = Field("name", description="Column to sort by.")
    dir: Literal["asc", "desc"] = Field("asc", description="Sort direction.")


class SupplierPatchIn(SupplierRefIn):
    name: SupplierName | None = Field(None, description="The supplier's new name.", examples=["Iberdrola Clientes"])
    tax_id: str | None = Field(None, max_length=32, description="Its new tax ID; empty clears it.", examples=["B12345678"])
    field_values: FormFieldValues = None


class SupplierOut(Schema):
    id: UUID = Field(description="The supplier's id.")
    name: str = Field(description="The supplier's name.")
    tax_id: str = Field(description="The supplier's tax ID; empty when it has none.")
    expense_count: int = Field(description="How many expenses it has, whatever their status.")
    created_at: dt.datetime = Field(description="When its card was filed (ISO 8601, with its offset).")
    updated_at: dt.datetime = Field(description=D_CHANGED)


class SupplierDetailOut(SupplierOut):
    """One supplier, with the business's own fields."""

    custom_fields: list[CustomFieldValueOut] = Field(description="The active custom fields with its values.")


class SupplierListRow(CustomFieldsOnRow, SupplierOut):
    """A supplier as the list shows it, with its custom fields for the download."""


SupplierPage = Page[SupplierListRow]


# ── Balance ────────────────────────────────────────────────────────────────────────────────────────────────────────


#: What the balance's period is, for its input and its answers.
PERIOD = (
    "The period, on the business's calendar and by each document's issue date: this_month, last_month, this_quarter "
    "or this_year (this month by default), or a given month as YYYY-MM (2026-03), quarter as YYYY-Q1 to YYYY-Q4 "
    "(2026-Q1), half-year as YYYY-H1 or YYYY-H2 (2026-H1, the first half) or year as YYYY (2025), also past ones, or any "
    "range of dates as YYYY-MM-DD/YYYY-MM-DD (2025-07-01/2026-06-30, both days included)."
)


class BalanceIn(Schema):
    period: Period = Field("this_month", description=PERIOD, examples=["2026-Q1"])


class BalanceOut(Schema):
    period: Period = Field(description=PERIOD)
    date_from: dt.date = Field(description=D_FIRST)
    date_to: dt.date = Field(description=D_LAST)
    income: int | None = total("What was invoiced, without VAT, in cents.")
    expenses: int | None = total("The confirmed expenses, without the VAT that is deducted, in cents.")
    result: int | None = total("What the business is left with: income less expenses, in cents, its VAT already settled.")
    # The assistant's model reads it beside the figure, by its name (the app's ``choices``): with the result and the VAT
    # to pay alone it took one off the other.
    result_is: ResultIs | None = Field(
        description="How the result has its VAT settled: the VAT to pay already taken off, or the VAT to offset already "
        "counted.",
        json_schema_extra=BUSINESS_TOTALS,
    )
    vat_output: int | None = total("The VAT charged on what was invoiced, in cents.")
    vat_input: int | None = total("The VAT of the confirmed invoices received, in cents.")
    vat_due: int | None = total(
        "Output VAT less input VAT when it is more, an estimate of the VAT to pay, in cents; else 0. Already taken off "
        "the result."
    )
    vat_to_offset: int | None = total(
        "Input VAT less output VAT when it is more, the VAT left to offset, in cents; else 0. Already counted in the "
        "result."
    )
    payable: int | None = total("What the confirmed unpaid expenses add up to, of any date, in cents.")
    payable_count: int = Field(description="How many confirmed expenses are still to pay, of any date.")
    expense_count: int = Field(description="How many confirmed expenses were issued in the period.")


class CategoryAmountOut(Schema):
    category: CategoryName | Literal[""] = Field(description=D_CATEGORY)
    amount: int | None = total("What its expenses cost, in cents: an invoice its bases, a receipt its total.")
    count: int = Field(description="How many expenses it has.")


class DueOut(Schema):
    id: UUID = Field(description="The expense's id.")
    supplier_name: str = Field(description="Who issued it.")
    number: str = Field(description=D_NUMBER)
    due_date: dt.date = Field(description="The day it falls due, YYYY-MM-DD.")
    total: int | None = total("What is to be paid, tax included, in cents.")
    overdue: bool = Field(description="True when its due date has passed.")


class MonthAmountOut(Schema):
    month: dt.date = Field(description="The first day of the month.")
    amount: int | None = total("What the month's confirmed expenses cost, in cents.")


class SupplierAmountOut(Schema):
    id: UUID = Field(description="The supplier's id.")
    name: str = Field(description="The supplier's name.")
    amount: int | None = total("What its expenses of the period cost, in cents.")
    count: int = Field(description="How many expenses of the period it issued.")


class BreakdownOut(Schema):
    period: Period = Field(description=PERIOD)
    date_from: dt.date = Field(description=D_FIRST)
    date_to: dt.date = Field(description=D_LAST)
    categories: list[CategoryAmountOut] = Field(description="What the period spent on each category, most first.")
    upcoming: list[DueOut] = Field(description="The next due dates of the unpaid expenses, overdue first.")
    months: list[MonthAmountOut] = Field(description="The twelve months up to the period's last one, oldest first.")
    suppliers: list[SupplierAmountOut] = Field(description="The suppliers the period spent most on, most first.")


class PayableOut(Schema):
    payable: int | None = total("What the confirmed unpaid expenses add up to, of any date, in cents.")
    payable_count: int = Field(description="How many confirmed expenses are still to pay.")
    upcoming: list[DueOut] = Field(description="The next due dates of the unpaid expenses, overdue first.")


# ── Files ──────────────────────────────────────────────────────────────────────────────────────────────────────────


class FolderIn(Schema):
    folder: str = Field(
        "", max_length=100, description="A folder of the expenses' documents, «2026/invoices».", examples=["2026/invoices"]
    )


class FolderNodeOut(Schema):
    path: str = Field(description="Its path, the one to ask for: «2026» or «2026/invoices».")
    name: str = Field(description="Its name as the screen shows it, in the reader's language.")
    children: list["FolderNodeOut"] = Field(description="The folders in it.")


FolderNodeOut.model_rebuild()


class ReadOut(Schema):
    """The read that gives a document's bytes, and what it takes."""

    operation: str = Field(description="The operation that gives the bytes: «expense.expense.file».")
    params: dict[str, str] = Field(description="What it takes: the expense's id.")


class FolderFileOut(Schema):
    path: str = Field(description="Its path in the folder.")
    name: str = Field(description="Its name, by issue date, supplier and number.")
    size: int = Field(description="Bytes.")
    modified: dt.datetime | None = Field(description="When its expense was last changed (ISO 8601, with its offset).")
    content_type: str = Field(description="Its media type: «application/pdf», «image/jpeg»…")
    preview: FilePreview = Field(description="How the page shows it: «image», «pdf»… or «» when it is downloaded.")
    opens: str = Field(description="The screen that shows its expense.")
    read: ReadOut = Field(description="How to read its bytes.")


class FolderOut(Schema):
    folders: list[FolderNodeOut] = Field(description="Every folder: one per year of issue, with its kinds.")
    files: list[FolderFileOut] = Field(description="The documents of the folder asked for, by issue date.")


# ── Reading ────────────────────────────────────────────────────────────────────────────────────────────────────────


class ReadingRecordIn(Schema):
    id: UUID
    proposal: Proposal | None = None
    failure: Failure = ""
    #: The assistant said waiting may mend it: the reading is sent again later, while it has tries left.
    retriable: bool = False


class NothingIn(Schema):
    model_config = ConfigDict(json_schema_extra={"examples": [{}]})


class CountOut(Schema):
    count: int = Field(description="How many.")
