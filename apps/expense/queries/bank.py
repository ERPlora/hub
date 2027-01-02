"""Reading the bank (``READ ONLY``): the charges of the statements uploaded, with their state and the expense each goes
with, the statements, and the expenses a charge can be linked with by hand; and the finders ``services`` reuses: a
charge and a statement by their id, a charge's row."""

from uuid import UUID

from django.db.models import Case, CharField, Count, DateField, F, Q, QuerySet, Sum, Value, When
from django.db.models.functions import Abs, Greatest, Lower
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import operation

from apps.expense.models import BankCharge, BankChargeRejection, BankStatement, Expense
from apps.expense.schemas.bank import (
    CandidatesIn,
    CandidatesOut,
    ChargeListIn,
    ChargePage,
    ChargeSummaryIn,
    ChargeSummaryOut,
    StatementListIn,
    StatementPage,
)
from base.ordering import list_order
from base.text_search import contains_text

VIEW_BANK = "expense.view_bank"
MANAGE_BANK = "expense.manage_bank"
CHARGE_GONE = _("This charge no longer exists.")
STATEMENT_GONE = _("This statement no longer exists.")
#: The expenses a charge can go with: those read already, under review or confirmed.
MATCHABLE = (Expense.Status.TO_REVIEW, Expense.Status.CONFIRMED)
#: The most expenses offered at once to link with a charge; the search narrows them.
CANDIDATES_MAX = 20
#: What each column of the charges sorts by; ties by arrival.
CHARGE_ORDER = {
    "date": ("date", "created_at"),
    "description": (Lower("description"), "date", "created_at"),
    "amount": ("amount", "date", "created_at"),
}
STATEMENT_ORDER = {
    "created_at": ("created_at",),
    "file_name": (Lower("file_name"), "created_at"),
    "period_from": ("period_from", "created_at"),
    "charges_read": ("charges_read", "created_at"),
}


def with_status(rows: QuerySet[BankCharge]) -> QuerySet[BankCharge]:
    """The charges with their state: needing no invoice, matched with an expense, or missing it."""
    return rows.annotate(
        status=Case(
            When(no_invoice_needed=True, then=Value("not_needed")),
            When(expense__isnull=False, then=Value("matched")),
            default=Value("missing"),
            output_field=CharField(),
        )
    )


@operation(
    "expense.charge.list",
    kind="query",
    permission=VIEW_BANK,
    input=ChargeListIn,
    output=ChargePage,
    expose_api=True,
)
def charge_list(ctx: OperationContext, params: ChargeListIn) -> dict:
    """The bank debits of the uploaded statements, a page at a time, newest first: day, what the bank says, to whom, the
    amount in cents and its invoice. Each one's status is `missing` (it needs an invoice and has none), `matched` (tied
    to an expense, which comes with it) or `not_needed` (a fee, a tax, a payroll). Filtered by that status, a statement
    or dates, and searched in the bank's words."""
    rows = _charges_filtered(with_status(BankCharge.objects.select_related("expense", "statement")), params)
    order = list_order(*CHARGE_ORDER[params.sort], descending=params.dir == "desc")
    page = rows.order_by(*order)[params.offset : params.offset + params.limit]
    return {"rows": [charge_row(charge) for charge in page], "total": rows.count(), "limit": params.limit, "offset": params.offset}


def _charges_filtered(rows: QuerySet[BankCharge], params: ChargeListIn) -> QuerySet[BankCharge]:
    if params.search:
        rows = rows.filter(contains_text(params.search, "description", "details"))
    exact = {
        "status": params.status,
        "statement_id": params.statement_id,
        "date__gte": params.date_from,
        "date__lte": params.date_to,
    }
    return rows.filter(**{field: value for field, value in exact.items() if value is not None})


def charge_row(charge: BankCharge) -> dict:
    """A charge as the list shows it; its ``status`` is the annotated one, or worked out when it was not read so."""
    expense = charge.expense
    return {
        "id": charge.pk,
        "date": charge.date,
        "description": charge.description,
        "details": charge.details,
        "amount": charge.amount,
        "status": getattr(charge, "status", None) or status_of(charge),
        "expense": None if expense is None else _expense_of(expense),
        "difference": None if expense is None or expense.total == charge.amount else charge.amount - expense.total,
        "statement_id": charge.statement_id,
        "statement_name": charge.statement.file_name,
    }


def _expense_of(expense) -> dict:
    return {
        "id": expense.pk,
        "title": expense.title,
        "status": expense.status,
        "supplier_name": expense.supplier_name,
        "number": expense.number,
        "issue_date": expense.issue_date,
        "total": expense.total,
        "file_name": expense.file_name,
    }


def status_of(charge: BankCharge) -> str:
    if charge.no_invoice_needed:
        return "not_needed"
    return "matched" if charge.expense_id else "missing"


@operation(
    "expense.statement.list",
    kind="query",
    permission=VIEW_BANK,
    input=StatementListIn,
    output=StatementPage,
    expose_api=True,
)
def statement_list(ctx: OperationContext, params: StatementListIn) -> dict:
    """The bank statements uploaded, newest first, a page at a time: each one's file, how many debits were read from it and
    of which days. It also tells whether a PDF or a photo is still being read, or why it could not be read."""
    rows = BankStatement.objects.all()
    order = list_order(*STATEMENT_ORDER[params.sort], descending=params.dir == "desc", nulls_last=True)
    page = list(rows.order_by(*order)[params.offset : params.offset + params.limit])
    return {"rows": page, "total": rows.count(), "limit": params.limit, "offset": params.offset}


@operation(
    "expense.charge.candidates",
    kind="query",
    permission=VIEW_BANK,
    input=CandidatesIn,
    output=CandidatesOut,
    expose_api=True,
)
def candidates(ctx: OperationContext, params: CandidatesIn) -> dict:
    """The expenses a bank debit can be tied to, by the debit's id: the 20 nearest in amount and, for the same amount, in
    issue date. Only expenses to review or confirmed that go with no debit yet and were not let go of for this one;
    searched by supplier or number. expense.charge.link ties the one chosen."""
    charge = find_charge(params.id)
    rows = Expense.objects.filter(status__in=MATCHABLE, bank_charge__isnull=True).exclude(
        pk__in=BankChargeRejection.objects.filter(charge=charge).values("expense_id")
    )
    if params.search:
        rows = rows.filter(contains_text(params.search, "supplier_name", "number"))
    day = Value(charge.date, output_field=DateField())
    closest = rows.annotate(
        amount_gap=Abs(F("total") - charge.amount), day_gap=Greatest(F("issue_date") - day, day - F("issue_date"))
    ).order_by("amount_gap", F("day_gap").asc(nulls_last=True), "created_at", "id")
    return {"rows": list(closest[:CANDIDATES_MAX])}


@operation(
    "expense.charge.summary",
    kind="query",
    permission=VIEW_BANK,
    input=ChargeSummaryIn,
    output=ChargeSummaryOut,
    expose_api=True,
)
def charge_summary(ctx: OperationContext, params: ChargeSummaryIn) -> dict:
    """How many bank debits lack their invoice and what they add up to, in cents, between two dates or of any. It also
    gives how far the debits are from the totals of the expenses tied to them, and how many statements are uploaded. The
    amounts are null for whoever may not see the business's totals."""
    dates = {"date__gte": params.date_from, "date__lte": params.date_to}
    charges = BankCharge.objects.filter(**{field: day for field, day in dates.items() if day is not None})
    missing = Q(no_invoice_needed=False, expense__isnull=True)
    figures = charges.aggregate(
        missing=Count("pk", filter=missing),
        missing_amount=Sum("amount", filter=missing, default=0),
        difference=Sum(F("amount") - F("expense__total"), filter=Q(expense__isnull=False), default=0),
    )
    return {"statements": BankStatement.objects.count(), **figures}


def find_charge(charge_id: UUID, *, lock: bool = False) -> BankCharge:
    """The charge ``charge_id``, its row locked until the end of the command's transaction when ``lock``."""
    found = BankCharge.objects.filter(pk=charge_id).select_related("statement")
    charge = (found.select_for_update(of=("self",)) if lock else found).first()
    if charge is None:
        raise NotFound(str(CHARGE_GONE))
    return charge


def find_statement(statement_id: UUID, *, lock: bool = False) -> BankStatement:
    """The statement ``statement_id``, its row locked until the end of the command's transaction when ``lock``."""
    found = BankStatement.objects.filter(pk=statement_id)
    statement = (found.select_for_update() if lock else found).first()
    if statement is None:
        raise NotFound(str(STATEMENT_GONE))
    return statement
