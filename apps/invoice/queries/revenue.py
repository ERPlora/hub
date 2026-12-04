"""What has come in, in a period (INVOICE-F44, INVOICE-F45): the fiscal documents issued in it, by their issue date,
which is what the Home's panel and the report's figures read.

Every charged sale already leaves its ticket or its invoice, so the sales are never added apart. A rectifying invoice is
negative and takes off in its own period; a cancelled document still counts, next to the rectification that cancelled
it, so a void nets to nothing; the full invoice that replaces a ticket repeats the ticket's figures and is left out."""

import datetime as dt
from decimal import Decimal

from django.db.models import Count, F, OuterRef, Q, QuerySet, Subquery, Sum
from django.db.models.functions import Coalesce
from live.context import OperationContext
from live.operations import operation

from apps.invoice.models import RECTIFYING_TYPES, SIMPLIFIED_TYPES, Invoice
from apps.invoice.queries.ownership import ALL_INVOICES, INVOICES
from apps.invoice.revenue_periods import resolve
from apps.invoice.schemas.revenue import RevenueIn, RevenueOut
from apps.tax.queries.calculation import round_half_up
from apps.tax.queries.jurisdiction import business_tax_kind, business_today

#: The full invoice that replaces a ticket: its figures are the ticket's, already counted.
REPLACEMENT = "F3"
#: The ordinary documents counted one by one: an invoice and a ticket.
ISSUED_ONE_BY_ONE = ("F1", "F2")


def issued(ctx: OperationContext, first: dt.date, last: dt.date) -> QuerySet[Invoice]:
    """The documents issued from ``first`` to ``last``, both included, that the caller's figures add up."""
    return INVOICES.counted(ctx).filter(issue_date__gte=first, issue_date__lte=last)


def counted(ctx: OperationContext, first: dt.date, last: dt.date) -> QuerySet[Invoice]:
    """The documents that make the revenue of ``first`` to ``last``."""
    return issued(ctx, first, last).exclude(invoice_type=REPLACEMENT)


def running(documents: QuerySet[Invoice], first: dt.date, last: dt.date) -> list[int]:
    """The running revenue without tax at the end of each day from ``first`` to ``last``."""
    by_day = dict(documents.order_by().values_list("issue_date").annotate(base=Sum("base_amount")))
    days, total = [], 0
    for offset in range((last - first).days + 1):
        total += by_day.get(first + dt.timedelta(days=offset), 0)
        days.append(total)
    return days


def _totals(documents: QuerySet[Invoice]) -> dict:
    zero = 0
    figures = documents.aggregate(
        base=Coalesce(Sum("base_amount"), zero),
        tax=Coalesce(Sum("tax_amount"), zero),
        total=Coalesce(Sum("total_amount"), zero),
        tickets=Coalesce(Sum("base_amount", filter=Q(invoice_type__in=SIMPLIFIED_TYPES)), zero),
        documents=Count("id", filter=Q(invoice_type__in=ISSUED_ONE_BY_ONE)),
    )
    count = figures["documents"]
    return {
        **figures,
        "invoices": figures["base"] - figures["tickets"],
        "average": round_half_up(Decimal(figures["base"]) / count) if count else 0,
    }


def _pending(ctx: OperationContext, first: dt.date, last: dt.date) -> dict:
    """What is still to be collected of the documents issued from ``first`` to ``last``: those issued and not paid,
    rectifying ones apart and a ticket replaced by its invoice left out (what is owed is the invoice), less what the
    customer withholds and what their rectifications took off."""
    taken = (
        INVOICES.counted(ctx)
        .filter(rectifies=OuterRef("pk"))
        .order_by()
        .values("rectifies")
        .annotate(total=Sum("total_amount"))
        .values("total")
    )
    owed = (
        issued(ctx, first, last)
        .filter(status=Invoice.Status.ISSUED, substitutions__isnull=True)
        .exclude(invoice_type__in=RECTIFYING_TYPES)
        .annotate(left=F("total_amount") - F("withholding_amount") + Coalesce(Subquery(taken), 0))
        .aggregate(amount=Coalesce(Sum("left"), 0), count=Count("id"))
    )
    return {"pending": owed["amount"], "pending_count": owed["count"]}


def _previous(ctx: OperationContext, period) -> dict | None:
    """The period before, to compare with: none when it has no documents."""
    documents = counted(ctx, period.previous_start, period.previous_end)
    if not documents.exists():
        return None
    daily = running(documents, period.previous_start, period.previous_end)
    return {
        "date_from": period.previous_start,
        "date_to": period.previous_end,
        "up_to": period.previous_up_to,
        "base": daily[(period.previous_up_to - period.previous_start).days],
        "daily": daily,
    }


def change(base: int, previous: dict | None) -> int | None:
    """``base`` against the stretch before, as a whole percentage of it; none with nothing to compare with."""
    if previous is None or previous["base"] == 0:
        return None
    return round_half_up(Decimal(base - previous["base"]) * 100 / abs(previous["base"]))


@operation(
    "invoice.invoice.revenue",
    kind="query",
    permission=ALL_INVOICES,
    input=RevenueIn,
    output=RevenueOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "how much have we invoiced this month?",
                "how much did we bill in December?",
                "what has come in this quarter, without VAT?",
                "how much is still to be collected of this month's invoices?",
                "are we invoicing more than last month?",
            ),
            "es": (
                "¿cuánto llevamos de ingresos este mes?",
                "dime los ingresos de diciembre",
                "¿cuánto ha entrado este trimestre sin IVA?",
                "¿cuánto nos falta por cobrar este mes?",
                "¿vamos mejor o peor que el mes pasado?",
            ),
        },
        "description": "The business's revenue in a period (this month, last month, this quarter or this year): what "
        "its invoices and tickets add up to without tax, rectifying ones taken off, with the tax, the total, the "
        "invoices' and the tickets' parts, how many documents and the average one, what is still to be collected, the "
        "running total day by day and the change against the same stretch of the period before. The till's tickets are "
        "among them. Money in cents.",
    },
)
def revenue(ctx: OperationContext, params: RevenueIn) -> dict:
    period = resolve(params.period, business_today())
    documents = counted(ctx, period.start, period.up_to)
    totals = _totals(documents)
    previous = _previous(ctx, period)
    return {
        "period": params.period,
        "date_from": period.start,
        "date_to": period.end,
        "up_to": period.up_to,
        "tax_kind": business_tax_kind(),
        **totals,
        **_pending(ctx, period.start, period.up_to),
        "daily": running(documents, period.start, period.up_to),
        "previous": previous,
        "change": change(totals["base"], previous),
    }
