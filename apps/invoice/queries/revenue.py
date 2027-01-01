"""What has come in, in a period (INVOICE-F44, INVOICE-F45): the fiscal documents issued in it, by their issue date,
which is what the Home's panel and the report's figures read.

Every charged sale already leaves its ticket or its invoice, so the sales are never added apart. A rectifying invoice is
negative and takes off in its own period, where the amount it takes off fell (a rectification of the full invoice that
replaced a ticket, off the tickets); a cancelled document still counts, next to the rectification that cancelled it, so a
void nets to nothing, and a voided sale is no document, as Sales counts it; the full invoice that replaces a ticket
repeats the ticket's figures and is left out."""

import datetime as dt
from decimal import Decimal

from django.db.models import Count, Exists, OuterRef, Q, QuerySet, Sum
from django.db.models.functions import Coalesce
from live.context import OperationContext
from live.operations import operation

from apps.invoice.models import SIMPLIFIED_TYPES, Invoice
from apps.invoice.queries.ownership import ALL_INVOICES, INVOICES
from apps.invoice.queries.owed import still_owed
from apps.invoice.revenue_periods import resolve
from apps.invoice.schemas.revenue import RevenueIn, RevenueOut
from apps.tax.queries.calculation import round_half_up
from apps.tax.queries.jurisdiction import business_tax_kind, business_today

#: The full invoice that replaces a ticket: its figures are the ticket's, already counted.
REPLACEMENT = "F3"
#: The ordinary documents counted one by one: an invoice and a ticket.
ISSUED_ONE_BY_ONE = ("F1", "F2")
#: What counts as tickets: a simplified document, and what rectifies the full invoice that replaced a ticket, since a
#: rectification falls where the amount it takes off fell.
TICKETS = Q(invoice_type__in=SIMPLIFIED_TYPES) | Q(rectifies__invoice_type=REPLACEMENT)


def added_once(documents: QuerySet[Invoice], *, listed: QuerySet[Invoice] | None = None) -> QuerySet[Invoice]:
    """Of ``documents``, those whose figures add up: a full invoice that replaced a ticket repeats the ticket's. Among
    the documents of a list, ``listed``, it only repeats the ones of a ticket that is there too."""
    repeated = Q(invoice_type=REPLACEMENT)
    return documents.exclude(repeated if listed is None else repeated & Q(substitutes__in=listed))


def issued(own: QuerySet[Invoice], first: dt.date, last: dt.date) -> QuerySet[Invoice]:
    """Of ``own`` (what the caller's figures add up), the documents issued from ``first`` to ``last``, both included."""
    return own.filter(issue_date__gte=first, issue_date__lte=last)


def counted(own: QuerySet[Invoice], first: dt.date, last: dt.date) -> QuerySet[Invoice]:
    """Of ``own``, the documents that make the revenue of ``first`` to ``last``."""
    return added_once(issued(own, first, last))


def running(documents: QuerySet[Invoice], first: dt.date, last: dt.date) -> list[int]:
    """The running revenue without tax at the end of each day from ``first`` to ``last``."""
    by_day = dict(documents.order_by().values_list("issue_date").annotate(base=Sum("base_amount")))
    days, total = [], 0
    for offset in range((last - first).days + 1):
        total += by_day.get(first + dt.timedelta(days=offset), 0)
        days.append(total)
    return days


def _voided(own: QuerySet[Invoice]) -> Exists:
    """Whether a document's sale was voided: the void rectifies it, or the full invoice that replaced it. As Sales
    counts it, a voided sale is no document; a refunded one still is."""
    voids = own.filter(source_type=Invoice.Source.VOID)
    return Exists(voids.filter(Q(rectifies=OuterRef("pk")) | Q(rectifies__substitutes=OuterRef("pk"))))


def _totals(own: QuerySet[Invoice], documents: QuerySet[Invoice]) -> dict:
    zero = 0
    figures = documents.annotate(voided=_voided(own)).aggregate(
        base=Coalesce(Sum("base_amount"), zero),
        tax=Coalesce(Sum("tax_amount"), zero),
        total=Coalesce(Sum("total_amount"), zero),
        ticket_base=Coalesce(Sum("base_amount", filter=TICKETS), zero),
        documents=Count("id", filter=Q(invoice_type__in=ISSUED_ONE_BY_ONE, voided=False)),
    )
    count = figures["documents"]
    return {
        **figures,
        "invoice_base": figures["base"] - figures["ticket_base"],
        "average": round_half_up(Decimal(figures["base"]) / count) if count else 0,
    }


def _pending(own: QuerySet[Invoice], first: dt.date, last: dt.date) -> dict:
    """What is still to be collected of the documents issued from ``first`` to ``last``: those issued and not paid,
    rectifying ones apart and a ticket replaced by its invoice left out (what is owed is the invoice), less what the
    customer withholds and what their rectifications took off."""
    owed = still_owed(issued(own, first, last)).aggregate(amount=Coalesce(Sum("left"), 0), count=Count("id"))
    return {"pending_amount": owed["amount"], "pending_count": owed["count"]}


def _previous(own: QuerySet[Invoice], period) -> dict | None:
    """The period before, to compare with: none when it has no documents."""
    documents = counted(own, period.previous_start, period.previous_end)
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
                "what has come in this quarter before VAT?",
                "how are we doing against November?",
                "how much did we invoice in October?",
                "how much did we invoice last year?",
            ),
            "es": (
                "¿cuánto llevamos de ingresos este mes?",
                "dime los ingresos de diciembre",
                "¿cuánto ha entrado este trimestre sin IVA?",
                "¿cómo vamos frente a noviembre?",
                "¿cuánto facturamos en octubre?",
                "¿cuánto facturamos el año pasado?",
            ),
        },
        "description": "The business's income in a period (this month, last month, this quarter, this year, a given "
        "month, quarter, half-year or year, or any range of dates): what its invoices and tickets add up to before tax, rectifying ones taken "
        "off, with the tax, the total, the invoices' and the tickets' parts, how many were issued and the average one, "
        "what is still to be collected of them, the running total day by day and the change against the same stretch "
        "of the period before (the month, quarter, half-year or year before a given one; as many days just before a "
        "range). Amounts in cents.",
    },
)
def revenue(ctx: OperationContext, params: RevenueIn) -> dict:
    """The business's income in a period, before tax: its invoices and tickets, rectifying ones taken off. It also gives
    the tax, the total, what is still to be collected, how many were issued, the average one, the running total day by
    day and the change against the stretch before; amounts in cents. invoice.invoice.revenue_breakdown splits it."""
    period = resolve(params.period, business_today())
    own = INVOICES.counted(ctx)
    documents = counted(own, period.start, period.up_to)
    totals = _totals(own, documents)
    previous = _previous(own, period)
    return {
        "period": params.period,
        "date_from": period.start,
        "date_to": period.end,
        "up_to": period.up_to,
        "tax_kind": business_tax_kind(),
        **totals,
        **_pending(own, period.start, period.up_to),
        "daily": running(documents, period.start, period.up_to),
        "previous": previous,
        "change": change(totals["base"], previous),
    }
