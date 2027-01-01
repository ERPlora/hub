"""The balance of income and expenses (``READ ONLY``): Invoicing's income and output VAT for a period, by name, a given
month, quarter, half-year or year, or a range of dates, asked with the caller's permissions; the confirmed expenses
issued in it, where an invoice costs its bases (its VAT is deducted) and a receipt its whole total; the VAT to pay or to
offset; what the business owes its suppliers today; and how the expenses split by category, by month and by supplier.
"""

import datetime as dt

from django.db.models import Count, Expression, F, QuerySet, Sum
from django.db.models.functions import Coalesce, TruncMonth
from django.utils import timezone
from live.context import OperationContext
from live.operations import operation

from apps.expense.models import Expense, ExpenseTaxLine
from apps.expense.queries.expenses import VIEW_BALANCE
from apps.expense.queries.unpaid import unpaid, unpaid_due
from apps.expense.schemas import BalanceIn, BalanceOut, BreakdownOut, NothingIn, PayableOut
from apps.invoice.revenue_periods import months_back
from base.business import business_zone
from base.operations import call

#: How many due dates the breakdown lists.
UPCOMING = 10
#: How many months the breakdown draws, the period's last one included.
MONTHS = 12
#: How many suppliers the breakdown ranks.
TOP_SUPPLIERS = 5

_ASKS_SUMMARY = {
    "en": (
        "how much did I spend this quarter and what is left after income?",
        "how much VAT will I have to pay this quarter?",
        "how much did I spend in the first half of 2026?",
    ),
    "es": (
        "¿cuánto he gastado este trimestre y cuánto me queda?",
        "¿cuánto IVA me va a tocar pagar este trimestre?",
        "¿cuánto gasté en el primer semestre de 2026?",
    ),
}
_ASKS_BREAKDOWN = {
    "en": (
        "what did I spend most on this year, by category?",
        "which supplier bills fall due next?",
        "what did my expenses go on in the second quarter of 2025?",
        "who did I spend the most with this year?",
    ),
    "es": (
        "¿en qué categoría he gastado más este año?",
        "¿qué facturas de proveedores vencen pronto?",
        "¿en qué se me fueron los gastos en el segundo trimestre de 2025?",
        "¿con quién he gastado más este año?",
    ),
}
#: The periods both operations take, as their descriptions say them.
_PERIODS = (
    "this month, last month, this quarter, this year, a given month, quarter, half-year or year, also past ones, or "
    "any range of dates, counted by each document's issue date"
)


@operation(
    "expense.balance.summary",
    kind="query",
    permission=VIEW_BALANCE,
    input=BalanceIn,
    output=BalanceOut,
    expose_api=True,
    ai={
        "description": f"Income and expenses of a period ({_PERIODS}): income invoiced without VAT, confirmed expenses "
        "without the VAT that is deducted, the result (what the business is left with: income less expenses, the "
        "VAT to pay already taken off and the VAT to offset already counted), output and input VAT with the VAT to pay "
        "or to offset (an estimate), and what is owed to suppliers today. Amounts in cents.",
        "asks": _ASKS_SUMMARY,
    },
)
def summary(ctx: OperationContext, data: BalanceIn) -> dict:
    """Income and expenses of a period, in cents: income and confirmed expenses without VAT, the result, the VAT to pay or
    to offset and what is owed today. The period, this month by default, counts each document by its issue date. A
    received invoice costs its bases, as its VAT is deducted, and a receipt its whole total. The result is income less
    expenses with the VAT to pay already taken off, or the VAT to offset already counted. The split by category, month
    and supplier is expense.balance.breakdown. The amounts are null for whoever may not see the business's totals."""
    income = call(ctx, "invoice.invoice.revenue", {"period": data.period})
    issued = _confirmed().filter(issue_date__range=(income.date_from, income.date_to))
    invoices = ExpenseTaxLine.objects.filter(expense__in=issued.filter(kind=Expense.Kind.INVOICE))
    bases_and_vat = invoices.aggregate(base=Coalesce(Sum("base"), 0), tax=Coalesce(Sum("tax"), 0))
    receipts = issued.filter(kind=Expense.Kind.RECEIPT).aggregate(total=Coalesce(Sum("total"), 0))["total"]
    owed = _owed()
    expenses = bases_and_vat["base"] + receipts
    # Without the business's totals Invoicing answers none, and so does every figure of this answer.
    income_base, income_tax = income.base or 0, income.tax or 0
    vat = income_tax - bases_and_vat["tax"]
    return {
        "period": data.period,
        "date_from": income.date_from,
        "date_to": income.date_to,
        "income": income_base,
        "expenses": expenses,
        "result": income_base - expenses,
        "result_is": "vat_to_offset_counted" if vat < 0 else "vat_due_taken_off",
        "vat_output": income_tax,
        "vat_input": bases_and_vat["tax"],
        "vat_due": max(vat, 0),
        "vat_to_offset": max(-vat, 0),
        "payable": owed["total"],
        "payable_count": owed["count"],
        "expense_count": issued.count(),
    }


@operation(
    "expense.balance.breakdown",
    kind="query",
    permission=VIEW_BALANCE,
    input=BalanceIn,
    output=BreakdownOut,
    expose_api=True,
    ai={
        "description": f"The confirmed expenses of a period ({_PERIODS}) by category and by who issued them (the "
        "five with the most), most first, by month for the year up to it, and the next due dates of the unpaid ones, "
        "overdue first. Amounts in cents.",
        "asks": _ASKS_BREAKDOWN,
    },
)
def breakdown(ctx: OperationContext, data: BalanceIn) -> dict:
    """How the confirmed expenses of a period split, in cents: by category, by the five suppliers with the most and by
    month over the year up to it. It also brings the next due dates of the unpaid expenses, overdue first, whatever the
    period. The period, this month by default, counts each document by its issue date; the totals and the result are
    expense.balance.summary. The amounts are null for whoever may not see the business's totals."""
    period = call(ctx, "invoice.invoice.revenue", {"period": data.period})
    issued = _confirmed().filter(issue_date__range=(period.date_from, period.date_to))
    return {
        "period": data.period,
        "date_from": period.date_from,
        "date_to": period.date_to,
        "categories": _by_category(issued),
        "upcoming": _upcoming(),
        "months": _by_month(period.date_to),
        "suppliers": _by_supplier(issued),
    }


@operation(
    "expense.balance.payable",
    kind="query",
    permission=VIEW_BALANCE,
    input=NothingIn,
    output=PayableOut,
    expose_api=True,
)
def payable(ctx: OperationContext, data: NothingIn) -> dict:
    """What the business owes its suppliers today, whatever the date of each bill: the total in cents, how many bills they
    are, and the next due dates, overdue first. It takes no period, unlike the summary of a period's income and
    expenses; the amounts are null for whoever may not see the business's totals."""
    owed = _owed()
    return {"payable": owed["total"], "payable_count": owed["count"], "upcoming": _upcoming()}


def _confirmed() -> QuerySet[Expense]:
    return Expense.objects.filter(status=Expense.Status.CONFIRMED)


def _owed() -> dict:
    """What the confirmed unpaid expenses of any date add up to, and how many they are."""
    return unpaid().aggregate(total=Coalesce(Sum("total"), 0), count=Count("id"))


def _amounts(issued: QuerySet[Expense], on_line: F | Expression, on_expense: F | Expression) -> dict:
    """What ``issued`` costs by a key, read as ``on_line`` from an invoice's tax line and as ``on_expense`` from a
    receipt: an invoice costs its bases (its VAT is deducted) and a receipt its whole total."""
    invoices = ExpenseTaxLine.objects.filter(expense__in=issued.filter(kind=Expense.Kind.INVOICE))
    receipts = issued.filter(kind=Expense.Kind.RECEIPT)
    amounts: dict = {}
    for rows, key, field in ((invoices, on_line, "base"), (receipts, on_expense, "total")):
        for value, amount in rows.order_by().annotate(key=key).values_list("key").annotate(amount=Sum(field)):
            amounts[value] = amounts.get(value, 0) + amount
    return amounts


def _by_category(issued: QuerySet[Expense]) -> list[dict]:
    amounts = _amounts(issued, F("expense__category"), F("category"))
    counts = dict(issued.values_list("category").annotate(count=Count("id")).values_list("category", "count"))
    rows = [{"category": category, "amount": amounts.get(category, 0), "count": count} for category, count in counts.items()]
    return sorted(rows, key=lambda row: (-row["amount"], row["category"] == "", row["category"]))


def _by_month(last_day: dt.date) -> list[dict]:
    last = last_day.replace(day=1)
    months = [months_back(last, back) for back in range(MONTHS - 1, -1, -1)]
    issued = _confirmed().filter(issue_date__range=(months[0], last_day))
    amounts = _amounts(issued, TruncMonth("expense__issue_date"), TruncMonth("issue_date"))
    return [{"month": month, "amount": amounts.get(month, 0)} for month in months]


def _by_supplier(issued: QuerySet[Expense]) -> list[dict]:
    amounts = _amounts(issued, F("expense__supplier_id"), F("supplier_id"))
    cards = issued.exclude(supplier=None).order_by().values_list("supplier_id", "supplier__name").annotate(count=Count("id"))
    rows = [{"id": pk, "name": name, "amount": amounts.get(pk, 0), "count": count} for pk, name, count in cards]
    return sorted(rows, key=lambda row: (-row["amount"], row["name"]))[:TOP_SUPPLIERS]


def _upcoming() -> list[dict]:
    today = timezone.localdate(timezone=business_zone())
    unpaid = unpaid_due().order_by("due_date", "id")[:UPCOMING]
    return [
        {
            "id": expense.pk,
            "supplier_name": expense.supplier_name,
            "number": expense.number,
            "due_date": expense.due_date,
            "total": expense.total,
            "overdue": expense.due_date < today,
        }
        for expense in unpaid
    ]
