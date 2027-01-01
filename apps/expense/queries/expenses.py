"""Reading the expenses (``READ ONLY``): the list with its review queue, one expense whole and its document; and the
finders ``services`` reuses: an expense by its id, its detail and the expenses it may duplicate.

A possible duplicate is another expense, read already, with the same supplier (its tax ID, or its name when it has
none) and, with a number, the same number and year; a receipt without number, the same day and total. Only an expense
to review carries the warning: confirming it is the person's decision, either way.
"""

import base64
from uuid import UUID

from django.db.models import BooleanField, Exists, ExpressionWrapper, OuterRef, Q, QuerySet, Sum, Value
from django.db.models.functions import Coalesce, Lower, NullIf, Trim, Upper
from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import operation

from apps.expense.documents import read, shown_name
from apps.expense.models import BankCharge, Expense, ExpenseTaxLine
from apps.expense.queries.unpaid import status_filter
from apps.expense.schemas import (
    ExpenseFileIn,
    ExpenseFileOut,
    ExpenseFiltersIn,
    ExpenseListIn,
    ExpenseOut,
    ExpensePage,
    ExpenseRefIn,
)
from base.files.names import served
from base.files.store import _store
from base.ordering import list_order
from base.text_search import contains_text

VIEW = "expense.view"
MANAGE = "expense.manage"
VIEW_BALANCE = "expense.view_balance"
#: Reading a document is the system's: no role holds it.
SYSTEM = "expense.system"
EXPENSE_GONE = _("This expense no longer exists.")
#: What each column of the list sorts by: the name the row shows (the supplier's, or the file's while it is being
#: read), in any case; ties by arrival.
EXPENSE_ORDER = {
    "created_at": ("created_at",),
    "supplier_name": (Lower(Coalesce(NullIf("supplier_name", Value("")), "file_name")), "created_at"),
    "number": (Lower("number"), "created_at"),
    "issue_date": ("issue_date", "created_at"),
    "total": ("total", "created_at"),
    "status": ("status", "created_at"),
    "paid": ("paid", "created_at"),
}


@operation(
    "expense.expense.list",
    kind="query",
    permission=VIEW,
    input=ExpenseListIn,
    output=ExpensePage,
    expose_api=True,
    ai={
        "description": "Lists the invoices and receipts the business received, newest on top unless sorted by another "
        "column: who issued each, its "
        "date, base, VAT, total, category, status (`reading`, `to_review` or `confirmed`) and whether it is settled; "
        "searches and filters them, a page at a time.",
        "asks": {
            "en": ("which received bills are still waiting to be reviewed?", "show me this month's expenses"),
            "es": ("¿qué gastos tengo por revisar?", "enséñame los gastos de este mes"),
        },
    },
)
def expense_list(ctx: OperationContext, params: ExpenseListIn) -> dict:
    """The invoices and receipts the business received, a page at a time, newest first unless sorted by another column.
    Each row has who issued it, its date, base, VAT and total in cents, category, status and whether it is paid;
    searched and filtered by supplier, dates, kind, category, status or payment. What a search adds up to is
    expense.expense.totals."""
    order = list_order(*EXPENSE_ORDER[params.sort], descending=params.dir == "desc", nulls_last=True)
    rows = listed(params)
    if params.status:
        rows = rows.filter(status_filter(params.status))
    rows = rows.order_by(*order)
    amounts = rows.annotate(base=Coalesce(Sum("tax_lines__base"), 0), vat=Coalesce(Sum("tax_lines__tax"), 0))
    page = list(amounts[params.offset : params.offset + params.limit])
    flagged = _flagged(page)
    for expense in page:
        expense.possible_duplicate = expense.pk in flagged
    return {"rows": page, "total": rows.count(), "limit": params.limit, "offset": params.offset}


def listed(params: ExpenseFiltersIn) -> QuerySet[Expense]:
    """The expenses the list keeps for its search and filters, whatever their status."""
    rows = _with_no_data(Expense.objects.all())
    if params.search:
        rows = rows.filter(contains_text(params.search, "supplier_name", "supplier_tax_id", "number"))
    exact = {
        "kind": params.kind,
        "category": params.category,
        "paid": params.paid,
        "supplier_id": params.supplier_id,
        "issue_date__gte": params.date_from,
        "issue_date__lte": params.date_to,
        "no_data": params.no_data,
    }
    return rows.filter(**{field: value for field, value in exact.items() if value is not None})


@operation(
    "expense.expense.get",
    kind="query",
    permission=VIEW,
    input=ExpenseRefIn,
    output=ExpenseOut,
    ai={
        "description": "Returns one received invoice or receipt by its id: who issued it and their tax ID, its "
        "reference, dates, VAT breakdown (per rate: base, rate and VAT), withholding, total, category, whether it is "
        "settled, its place in the register once confirmed, why it could not be read if so, and the expenses it may "
        "repeat.",
        "asks": {
            "en": ("what VAT does that expense carry?", "which register entry did that expense get?"),
            "es": ("¿qué IVA lleva ese gasto?", "¿qué registro le tocó a ese gasto?"),
        },
    },
)
def expense_get(ctx: OperationContext, data: ExpenseRefIn) -> dict:
    """One received invoice or receipt, by its id, with what its list shows plus its VAT breakdown per rate, withholding
    and document. It also gives its place in the register once confirmed, why it could not be read, the bank debit it
    goes with and the expenses it may repeat."""
    return detail(find_expense(data.id))


@operation(
    "expense.expense.file",
    kind="query",
    permission=VIEW,
    input=ExpenseFileIn,
    output=ExpenseFileOut,
    expose_api=True,
)
def expense_file(ctx: OperationContext, data: ExpenseFileIn) -> dict:
    """The document of an expense, by its id: the PDF or the photo kept with it, in base64, with its name, type and size.
    Its route streams the bytes themselves unless only JSON is accepted."""
    expense = find_expense(data.id)
    name = document_name(expense)
    return {
        **document_of(expense),
        "name": name,
        "filename": name,
        "key": expense.file_key,
        "content_base64": _in_base64(ctx, expense) if data.content else "",
    }


def _in_base64(ctx: OperationContext, expense: Expense) -> str:
    with translation.override(ctx.language), _store():
        return base64.b64encode(read(ctx.scope, expense.file_key)).decode()


def find_expense(expense_id: UUID, *, lock: bool = False) -> Expense:
    """The expense ``expense_id``, its row locked until the end of the command's transaction when ``lock``."""
    found = Expense.objects.filter(pk=expense_id)
    expense = (found.select_for_update(of=("self",)) if lock else found).first()
    if expense is None:
        raise NotFound(str(EXPENSE_GONE))
    return expense


def document_name(expense: Expense) -> str:
    """The name the document is listed and downloaded with in Files, from the expense's data."""
    return shown_name(
        issue_date=expense.issue_date,
        supplier_name=expense.supplier_name,
        number=expense.number,
        file_name=expense.file_name,
        extension=expense.file_key.rpartition(".")[2],
    )


def _no_data() -> Q:
    """A reading that ended without a failure and left every datum it brings empty: the document holds no invoice."""
    empty = Q(supplier_name="", supplier_tax_id="", number="", issue_date__isnull=True, total=0, category="")
    lines = ExpenseTaxLine.objects.filter(expense=OuterRef("pk"))
    return Q(status=Expense.Status.TO_REVIEW, reading_failure="") & empty & ~Exists(lines)


def _with_no_data(rows: QuerySet[Expense]) -> QuerySet[Expense]:
    """``rows``, each with ``no_data``."""
    return rows.annotate(no_data=ExpressionWrapper(_no_data(), output_field=BooleanField()))


def document_of(expense: Expense) -> dict:
    _content_type, preview = served(expense.file_key)
    return {"name": expense.file_name, "content_type": expense.file_type, "size": expense.file_size, "preview": preview}


def detail(expense: Expense) -> dict:
    """``expense`` as ``expense.expense.get`` answers it."""
    duplicates = possible_duplicates(expense)
    lines = list(expense.tax_lines.all())
    return {
        **{field.attname: getattr(expense, field.attname) for field in Expense._meta.concrete_fields},
        "title": expense.title,
        "registry": expense.registry,
        "base": sum(line.base for line in lines),
        "vat": sum(line.tax for line in lines),
        "supplier": expense.supplier,
        "vat_breakdown": lines,
        "duplicates": duplicates,
        "possible_duplicate": bool(duplicates),
        "no_data": _with_no_data(Expense.objects.filter(pk=expense.pk)).values_list("no_data", flat=True).get(),
        "document": document_of(expense),
        "bank_charge": BankCharge.objects.filter(expense=expense).values("date", "description").first(),
    }


def possible_duplicates(expense: Expense) -> list[Expense]:
    """The other expenses ``expense``, while to review, may duplicate, oldest first."""
    key = duplicate_key(expense)
    if key is None or expense.status != Expense.Status.TO_REVIEW:
        return []
    return [other for other in _candidates([expense]) if other.pk != expense.pk and duplicate_key(other) == key]


def _flagged(page: list[Expense]) -> set[UUID]:
    """The expenses of ``page`` to review that may duplicate another, read with one query."""
    waiting = [expense for expense in page if expense.status == Expense.Status.TO_REVIEW]
    keys: dict[tuple, set[UUID]] = {}
    for expense in waiting:
        key = duplicate_key(expense)
        if key is not None:
            keys.setdefault(key, set()).add(expense.pk)
    flagged: set[UUID] = set()
    for other in _candidates(waiting):
        flagged |= keys.get(duplicate_key(other), set()) - {other.pk}
    return flagged


def _candidates(expenses: list[Expense]) -> QuerySet[Expense]:
    numbers = {expense.number.strip().upper() for expense in expenses if expense.number}
    days = {expense.issue_date for expense in expenses if not expense.number and expense.issue_date}
    if not numbers and not days:
        return Expense.objects.none()
    return (
        Expense.objects.exclude(status=Expense.Status.READING)
        .annotate(number_key=Upper(Trim("number")))
        .filter(Q(number_key__in=numbers) | Q(number="", kind=Expense.Kind.RECEIPT, issue_date__in=days))
        .order_by("created_at", "id")
    )


def duplicate_key(expense: Expense) -> tuple | None:
    """What two expenses share when one may be the other: never for one being read or with no supplier or date."""
    tax_id, name = expense.supplier_tax_id.strip().upper(), expense.supplier_name.strip().casefold()
    supplier = ("tax_id", tax_id) if tax_id else ("name", name) if name else None
    if expense.status == Expense.Status.READING or supplier is None or expense.issue_date is None:
        return None
    if expense.number:
        return (supplier, "number", expense.number.strip().upper(), expense.issue_date.year)
    if expense.kind == Expense.Kind.RECEIPT:
        return (supplier, "receipt", expense.issue_date, expense.total)
    return None
