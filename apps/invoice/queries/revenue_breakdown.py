"""How the revenue of a period breaks down (INVOICE-F45), from the same documents as the revenue itself
(``revenue.counted``): the last twelve months, the taxable base by tax rate and the five customers with the most."""

from decimal import Decimal

from django.contrib.postgres.aggregates import ArrayAgg
from django.core.exceptions import EmptyResultSet
from django.db.models import Exists, F, OuterRef, Q, QuerySet, Sum, TextField, Value
from django.db.models.functions import Cast, Coalesce, NullIf, TruncMonth
from live.context import OperationContext
from live.operations import operation

from apps.invoice.models import Invoice
from apps.invoice.queries.ownership import ALL_INVOICES, INVOICES
from apps.invoice.queries.revenue import REPLACEMENT, counted
from apps.invoice.revenue_periods import months_back, resolve
from apps.invoice.schemas.revenue import RevenueBreakdownOut, RevenueIn
from apps.tax.queries.calculation import round_half_up
from apps.tax.queries.jurisdiction import business_tax_kind, business_today

MONTHS = 12
BEST_CUSTOMERS = 5

#: The base of each rate, added up by Postgres over every entry of the documents' breakdowns. A raw query needs a primary
#: key per row, so each one carries one of its documents.
RATES_SQL = """
    SELECT (array_agg(document.id))[1] AS id, entry->>'rate' AS entry_rate, SUM((entry->>'base')::bigint) AS entry_base
    FROM {table} AS document, jsonb_array_elements(document.tax_breakdown) AS entry
    WHERE document.id IN ({documents})
    GROUP BY entry->>'rate'
"""

#: Whom a document counts for: its customer's card, else the tax ID written on it, else the name.
WHO = Coalesce(
    Cast("customer_id", TextField()), NullIf("customer_tax_id", Value("")), "customer_name", output_field=TextField()
)


def _months(own: QuerySet[Invoice], up_to) -> list[dict]:
    last = up_to.replace(day=1)
    first = months_back(last, MONTHS - 1)
    by_month = dict(
        counted(own, first, up_to)
        .order_by()
        .annotate(month=TruncMonth("issue_date"))
        .values_list("month")
        .annotate(base=Sum("base_amount"))
    )
    months = [months_back(last, back) for back in range(MONTHS - 1, -1, -1)]
    return [{"month": month, "base": by_month.get(month, 0)} for month in months]


def _rates(documents: QuerySet[Invoice]) -> list[dict]:
    """The taxable base of each rate of the documents' tax breakdowns, the highest rate first."""
    try:
        inner, params = documents.order_by().values("pk").query.sql_with_params()
    except EmptyResultSet:  # documents that can hold nothing: no rate to add up
        return []
    sql = RATES_SQL.format(table=Invoice._meta.db_table, documents=inner)
    rows = [(row.entry_rate, round_half_up(Decimal(row.entry_base))) for row in documents.model.objects.raw(sql, params)]
    return [{"rate": rate, "base": base} for rate, base in sorted(rows, key=lambda row: Decimal(row[0]), reverse=True) if base]


def _customers(own: QuerySet[Invoice], documents: QuerySet[Invoice]) -> list[dict]:
    """The customers with the most revenue, each under the name of its latest document: two cards with the same name stay
    apart and a renamed card stays one. A ticket replaced by its full invoice counts as that invoice, which repeats its
    figures and names its customer, so the invoice's rectifications take off from the same customer."""
    replaced = Exists(own.filter(invoice_type=REPLACEMENT, substitutes=OuterRef("pk")))
    in_place = own.filter(invoice_type=REPLACEMENT, substitutes__in=documents)
    best = (
        own.filter(Q(pk__in=documents.exclude(replaced)) | Q(pk__in=in_place))
        .exclude(customer_name="")
        .order_by()
        .annotate(who=WHO)
        .values("who")
        .annotate(base=Sum("base_amount"))
        .alias(names=ArrayAgg("customer_name", order_by=("-issue_date", "-issued_at")))
        .filter(base__gt=0)
        .annotate(name=F("names__0"))
        .order_by("-base", "name")[:BEST_CUSTOMERS]
    )
    return [{"name": row["name"], "base": row["base"]} for row in best]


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
                "how has the income gone over the last year?",
                "how much of this quarter's income was at 10 % VAT?",
                "split of the income by VAT rate",
            ),
            "es": (
                "¿a qué clientes hemos vendido más este año?",
                "evolución de los ingresos del último año",
                "¿cuánta base imponible llevamos al 21 % este trimestre?",
                "reparto de los ingresos por tipo de IVA",
            ),
        },
        "description": "How the business's income of a period (this month, last month, this quarter, this year, a "
        "given month, quarter, half-year or year, or any range of dates) is split, before tax: the last twelve months up to it, the taxable base by tax rate and the five customers "
        "with the most income, rectifying invoices taken off. Amounts in cents.",
    },
)
def revenue_breakdown(ctx: OperationContext, params: RevenueIn) -> dict:
    """How the business's income of a period is split, before tax, rectifying invoices taken off. It gives the last
    twelve months up to it, the taxable base by tax rate and the five customers with the most income; amounts in cents.
    invoice.invoice.revenue gives the period's totals."""
    period = resolve(params.period, business_today())
    own = INVOICES.counted(ctx)
    documents = counted(own, period.start, period.up_to)
    return {
        "period": params.period,
        "date_from": period.start,
        "date_to": period.end,
        "up_to": period.up_to,
        "tax_kind": business_tax_kind(),
        "months": _months(own, period.up_to),
        "rates": _rates(documents),
        "customers": _customers(own, documents),
    }
