"""How the revenue of a period breaks down (INVOICE-F45), from the same documents as the revenue itself
(``revenue.counted``): the last twelve months, the taxable base by tax rate and the five customers with the most."""

from collections import defaultdict
from decimal import Decimal

from django.db.models import Sum
from django.db.models.functions import TruncMonth
from live.context import OperationContext
from live.operations import operation

from apps.invoice.queries.ownership import ALL_INVOICES
from apps.invoice.queries.revenue import counted
from apps.invoice.revenue_periods import months_back, resolve
from apps.invoice.schemas.revenue import RevenueBreakdownOut, RevenueIn
from apps.tax.queries.jurisdiction import business_tax_kind, business_today

MONTHS = 12
BEST_CUSTOMERS = 5


def _months(ctx: OperationContext, up_to) -> list[dict]:
    last = up_to.replace(day=1)
    first = months_back(last, MONTHS - 1)
    by_month = dict(
        counted(ctx, first, up_to)
        .order_by()
        .annotate(month=TruncMonth("issue_date"))
        .values_list("month")
        .annotate(base=Sum("base_amount"))
    )
    months = [months_back(last, back) for back in range(MONTHS - 1, -1, -1)]
    return [{"month": month, "base": by_month.get(month, 0)} for month in months]


def _rates(documents) -> list[dict]:
    """The taxable base of each rate, read from each document's tax breakdown."""
    by_rate: dict[str, int] = defaultdict(int)
    for breakdown in documents.values_list("tax_breakdown", flat=True):
        for item in breakdown:
            by_rate[item["rate"]] += item["base"]
    return [
        {"rate": rate, "base": base}
        for rate, base in sorted(by_rate.items(), key=lambda pair: Decimal(pair[0]), reverse=True)
        if base
    ]


def _customers(documents) -> list[dict]:
    best = (
        documents.exclude(customer_name="")
        .order_by()
        .values("customer_name")
        .annotate(base=Sum("base_amount"))
        .filter(base__gt=0)
        .order_by("-base", "customer_name")[:BEST_CUSTOMERS]
    )
    return [{"name": row["customer_name"], "base": row["base"]} for row in best]


@operation(
    "invoice.invoice.revenue_breakdown",
    kind="query",
    permission=ALL_INVOICES,
    input=RevenueIn,
    output=RevenueBreakdownOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "which customers have we invoiced the most this year?",
                "who are our best clients?",
                "how much came in month by month this year?",
                "how much of this quarter's revenue was at 10 % VAT?",
                "split of the revenue by VAT rate",
            ),
            "es": (
                "¿a qué clientes hemos vendido más este año?",
                "¿quiénes son nuestros mejores clientes?",
                "¿cuánto ha entrado mes a mes este año?",
                "¿cuánta base imponible llevamos al 21 % este trimestre?",
                "reparto de los ingresos por tipo de IVA",
            ),
        },
        "description": "How the business's revenue of a period (this month, last month, this quarter or this year) "
        "breaks down, without tax: the last twelve months up to it, the taxable base by tax rate and the five customers "
        "with the most revenue, rectifying invoices taken off. Money in cents.",
    },
)
def revenue_breakdown(ctx: OperationContext, params: RevenueIn) -> dict:
    period = resolve(params.period, business_today())
    documents = counted(ctx, period.start, period.up_to)
    return {
        "period": params.period,
        "date_from": period.start,
        "date_to": period.end,
        "up_to": period.up_to,
        "tax_kind": business_tax_kind(),
        "months": _months(ctx, period.up_to),
        "rates": _rates(documents),
        "customers": _customers(documents),
    }
