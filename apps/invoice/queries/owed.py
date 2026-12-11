"""What is still to be collected: the documents issued and not paid, rectifying ones apart and a ticket replaced by its
invoice left out (what is owed is the invoice), each with what is left of it once the customer's withholding and what
its rectifications took off are taken away. The revenue's pending figure and what each customer owes read it."""

from django.db.models import Count, F, OuterRef, Q, QuerySet, Subquery, Sum
from django.db.models.functions import Coalesce
from live.context import OperationContext
from live.operations import operation

from apps.invoice.models import RECTIFYING_TYPES, Invoice
from apps.invoice.queries.overdue import overdue
from apps.invoice.schemas.owed import OwedIn, OwedOut


def still_owed(own: QuerySet[Invoice]) -> QuerySet[Invoice]:
    """The documents of ``own`` still to be collected, each with what is left of it (``left``)."""
    taken = own.filter(rectifies=OuterRef("pk")).order_by().values("rectifies").annotate(total=Sum("total_amount"))
    return (
        own.filter(status=Invoice.Status.ISSUED, substitutions__isnull=True)
        .exclude(invoice_type__in=RECTIFYING_TYPES)
        .annotate(left=F("total_amount") - F("withholding_amount") + Coalesce(Subquery(taken.values("total")), 0))
    )


@operation(
    "invoice.invoice.owed",
    kind="query",
    permission="invoice.view_invoice",
    input=OwedIn,
    output=OwedOut,
    ai={
        "asks": {
            "en": ("how much does Bar La Plaza owe us?", "which of these customers have overdue invoices?"),
            "es": ("¿cuánto nos debe el Bar La Plaza?", "¿qué clientes tienen facturas vencidas sin pagar?"),
        },
        "description": "What each of the customers asked still owes: the sum of their invoices issued and not paid "
        "(less what they withhold and what their rectifications took off), and how much of it and how many of those "
        "invoices are past their due date. Customers who owe nothing are left out. Find the customer's id with "
        "customer.customer.list.",
    },
)
def owed(ctx: OperationContext, params: OwedIn) -> dict:
    """Of every invoice of each customer, whoever issued it: what a customer owes is the business's, not a document."""
    late = Q(pk__in=Invoice.objects.filter(overdue()).values("pk"))
    rows = (
        still_owed(Invoice.objects.filter(customer_id__in=params.customer_ids))
        .filter(left__gt=0)
        .values("customer_id")
        .annotate(
            owed=Sum("left"),
            overdue=Coalesce(Sum("left", filter=late), 0),
            overdue_count=Count("id", filter=late),
        )
        .order_by("customer_id")
    )
    return {"rows": list(rows)}
