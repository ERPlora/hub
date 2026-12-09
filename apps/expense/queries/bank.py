"""Reading the bank (``READ ONLY``): the charges of the statements uploaded, with their state and the expense each goes
with, and the statements; and the finders ``services`` reuses: a charge and a statement by their id, a charge's row."""

from uuid import UUID

from django.db.models import Case, CharField, QuerySet, Value, When
from django.db.models.functions import Lower
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation

from apps.expense.models import BankCharge, BankStatement
from apps.expense.schemas.bank import ChargeListIn, ChargePage, StatementListIn, StatementPage
from base.ordering import list_order
from base.text_search import contains_text

VIEW_BANK = "expense.view_bank"
MANAGE_BANK = "expense.manage_bank"
CHARGE_GONE = _("This charge no longer exists.")
STATEMENT_GONE = _("This statement no longer exists.")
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
    ai=INTERNAL,
)
def charge_list(ctx: OperationContext, params: ChargeListIn) -> dict:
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
        "statement_id": charge.statement_id,
        "statement_name": charge.statement.file_name,
    }


def _expense_of(expense) -> dict:
    return {
        "id": expense.pk,
        "status": expense.status,
        "supplier_name": expense.supplier_name,
        "number": expense.number,
        "issue_date": expense.issue_date,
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
    ai=INTERNAL,
)
def statement_list(ctx: OperationContext, params: StatementListIn) -> dict:
    rows = BankStatement.objects.all()
    order = list_order(*STATEMENT_ORDER[params.sort], descending=params.dir == "desc", nulls_last=True)
    page = list(rows.order_by(*order)[params.offset : params.offset + params.limit])
    return {"rows": page, "total": rows.count(), "limit": params.limit, "offset": params.offset}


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
