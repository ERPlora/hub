"""What the documents of the Invoices list add up to (INVOICE-F16), for its search and filters: the figures over the
list, what is still to be collected of them and the part of it past its due date, counted as the revenue report counts
them. Only what the caller's figures may add up counts: a person without the business's totals, their own."""

from django.db.models import Count, Q, Sum
from django.db.models.functions import Coalesce
from live.context import OperationContext
from live.operations import operation

from apps.invoice.queries.invoices import narrowed
from apps.invoice.queries.overdue import overdue
from apps.invoice.queries.owed import still_owed
from apps.invoice.queries.ownership import INVOICES
from apps.invoice.queries.revenue import added_once
from apps.invoice.schemas.invoices import InvoiceFiltersIn
from apps.invoice.schemas.list_totals import InvoiceTotalsOut


@operation(
    "invoice.invoice.totals",
    kind="query",
    permission="invoice.view_invoice",
    input=InvoiceFiltersIn,
    output=InvoiceTotalsOut,
)
def list_totals(ctx: OperationContext, params: InvoiceFiltersIn) -> dict:
    """What the documents of the list add up to with its same search and filters, tax included: how much was issued, how
    much of it is still to be collected and how much of that is overdue, each with its count."""
    own = INVOICES.counted(ctx)
    listed = narrowed(own, params)
    invoiced = added_once(listed, listed=listed).aggregate(amount=Coalesce(Sum("total_amount"), 0), count=Count("id"))
    late = Q(pk__in=listed.filter(overdue()).values("pk"))
    left = still_owed(listed).aggregate(
        amount=Coalesce(Sum("left"), 0),
        count=Count("id"),
        overdue_amount=Coalesce(Sum("left", filter=late), 0),
        overdue_count=Count("id", filter=late),
    )
    return {
        "invoiced_amount": invoiced["amount"],
        "invoiced_count": invoiced["count"],
        "pending_amount": left["amount"],
        "pending_count": left["count"],
        "overdue_amount": left["overdue_amount"],
        "overdue_count": left["overdue_count"],
    }
