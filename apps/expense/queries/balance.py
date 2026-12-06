"""The balance of income and expenses (``READ ONLY``): Invoicing's income and output VAT for a period, by name or a given
month, quarter, half-year or year, asked with the caller's permissions; the confirmed expenses issued in it, where an
invoice costs its bases (its VAT is deducted) and a receipt its whole total; the VAT to pay or to offset; and what the
business owes its suppliers today.
"""

from django.db.models import Count, QuerySet, Sum
from django.db.models.functions import Coalesce
from django.utils import timezone
from live.context import OperationContext
from live.operations import operation

from apps.expense.models import Expense, ExpenseTaxLine
from apps.expense.queries.expenses import VIEW_BALANCE
from apps.expense.schemas import BalanceIn, BalanceOut, BreakdownOut
from base.business import business_zone
from base.operations import call

#: How many due dates the breakdown lists.
UPCOMING = 10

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
    ),
    "es": (
        "¿en qué categoría he gastado más este año?",
        "¿qué facturas de proveedores vencen pronto?",
        "¿en qué se me fueron los gastos en el segundo trimestre de 2025?",
    ),
}
#: The periods both operations take, as their descriptions say them.
_PERIODS = (
    "this month, last month, this quarter, this year, or a given month, quarter, half-year or year, also past ones, "
    "counted by each document's issue date"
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
        "without the VAT that is deducted, the result, output and input VAT with the VAT to pay or to offset (an "
        "estimate), and what is owed to suppliers today. Amounts in cents.",
        "asks": _ASKS_SUMMARY,
    },
)
def summary(ctx: OperationContext, data: BalanceIn) -> dict:
    income = call(ctx, "invoice.invoice.revenue", {"period": data.period})
    issued = _confirmed().filter(issue_date__range=(income.date_from, income.date_to))
    invoices = ExpenseTaxLine.objects.filter(expense__in=issued.filter(kind=Expense.Kind.INVOICE))
    bases_and_vat = invoices.aggregate(base=Coalesce(Sum("base"), 0), tax=Coalesce(Sum("tax"), 0))
    receipts = issued.filter(kind=Expense.Kind.RECEIPT).aggregate(total=Coalesce(Sum("total"), 0))["total"]
    owed = _confirmed().filter(paid=False).aggregate(total=Coalesce(Sum("total"), 0), count=Count("id"))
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
        "description": f"The confirmed expenses of a period ({_PERIODS}) by category, most first, and the next due "
        "dates of the unpaid ones, overdue first. Amounts in cents.",
        "asks": _ASKS_BREAKDOWN,
    },
)
def breakdown(ctx: OperationContext, data: BalanceIn) -> dict:
    period = call(ctx, "invoice.invoice.revenue", {"period": data.period})
    issued = _confirmed().filter(issue_date__range=(period.date_from, period.date_to))
    return {
        "period": data.period,
        "date_from": period.date_from,
        "date_to": period.date_to,
        "categories": _by_category(issued),
        "upcoming": _upcoming(),
    }


def _confirmed() -> QuerySet[Expense]:
    return Expense.objects.filter(status=Expense.Status.CONFIRMED)


def _by_category(issued: QuerySet[Expense]) -> list[dict]:
    amounts: dict[str, int] = {}
    counts = dict(issued.values_list("category").annotate(count=Count("id")).values_list("category", "count"))
    invoices = ExpenseTaxLine.objects.filter(expense__in=issued.filter(kind=Expense.Kind.INVOICE))
    for category, amount in invoices.values_list("expense__category").annotate(amount=Sum("base")):
        amounts[category] = amounts.get(category, 0) + amount
    receipts = issued.filter(kind=Expense.Kind.RECEIPT).values_list("category").annotate(amount=Sum("total"))
    for category, amount in receipts:
        amounts[category] = amounts.get(category, 0) + amount
    rows = [{"category": category, "amount": amounts.get(category, 0), "count": count} for category, count in counts.items()]
    return sorted(rows, key=lambda row: (-row["amount"], row["category"] == "", row["category"]))


def _upcoming() -> list[dict]:
    today = timezone.localdate(timezone=business_zone())
    unpaid = _confirmed().filter(paid=False, due_date__isnull=False).order_by("due_date", "id")[:UPCOMING]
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
