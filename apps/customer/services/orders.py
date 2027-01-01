"""A customer put on an open order, or taken off it (CUSTOMER-F19)."""

from dataclasses import replace
from uuid import UUID

from django.utils import timezone
from live.context import OperationContext
from live.errors import AppInactive
from live.operations import UnknownOperation, get, operation
from live.outbox import record_event

from apps.customer import events
from apps.customer.models import OrderLink
from apps.customer.queries.reads import find_customer
from apps.customer.schemas.orders import OrderCustomerOut, OrderLinkIn
from base.operations import call

#: Sales' note that an open check changed its customer; Customers does not require Sales.
SALES_NOTE = "sale.order.note_customer"


def _tell_sales(ctx: OperationContext, order_id: UUID) -> None:
    """The customer of the order changes, so a charge of it that is open somewhere no longer holds. It is the
    platform's own note, whatever the caller may do in Sales; without Sales there is nobody to tell."""
    try:
        teller = replace(ctx, permissions=ctx.permissions | {get(SALES_NOTE).permission})
        call(teller, SALES_NOTE, {"order_id": str(order_id)})
    except (UnknownOperation, AppInactive):
        return


@operation(
    "customer.order.link",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="customer.manage",
    input=OrderLinkIn,
    output=OrderCustomerOut,
    ai={
        "description": "Links a customer to an open order, such as a table's check, as assigning one on the till does: "
        "the order is then in the customer's name (at most one per order; a new one replaces the old). With no customer "
        "given it takes the customer off.",
        "check": "customer.customer.said",
        "asks": {
            "en": ("put this order on Ana", "this tab is Luis's", "take the customer off this order"),
            "es": (
                "Ana es la clienta de este pedido",
                "quita el cliente de este pedido",
                "enlaza a Marta con esta cuenta",
            ),
        },
    },
)
def link_order(ctx: OperationContext, data: OrderLinkIn) -> dict:
    """Puts an open order, such as a table's check, in a customer's name. An order has one customer at most: a new
    one replaces the one it had, and with none given the customer is taken off."""
    unlinking = data.customer_id is None and not (data.customer or "").strip()
    # The card before the link, the order a merge takes them in (cards, then what hangs from them).
    customer = (
        None if unlinking else find_customer(ctx, data.customer_id, data.customer, lock=True)
    )
    linked = OrderLink.objects.filter(order_id=data.order_id).values_list("customer_id", flat=True).first()
    if linked == (customer.id if customer else None):
        return {"order_id": data.order_id, "customer_id": linked}
    # The check before its link: Tables holds the check already when it puts a customer on it.
    _tell_sales(ctx, data.order_id)
    link = OrderLink.objects.select_for_update().filter(order_id=data.order_id).first()
    if customer is None:
        if link is not None:
            link.delete()
            record_event(
                ctx,
                events.ORDER_UNLINKED,
                {"order_id": str(data.order_id), "customer_id": str(link.customer_id)},
            )
        return {"order_id": data.order_id, "customer_id": None}
    if link is None or link.customer_id != customer.id:
        OrderLink.objects.update_or_create(
            order_id=data.order_id,
            defaults={"customer": customer, "linked_at": timezone.now()},
        )
        record_event(
            ctx,
            events.ORDER_LINKED,
            {"order_id": str(data.order_id), "customer_id": str(customer.id)},
        )
    return {"order_id": data.order_id, "customer_id": customer.id}
