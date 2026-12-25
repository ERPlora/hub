"""Live queries of Sales orders and the events that re-run them after the COMMIT. The catalog and the usual products
are read once, when the customer is chosen: re-pricing them on every change of the catalog would cost every screen."""

from live.live_registry import live

from apps.sales_order.events import (
    CARD_EVENTS,
    INVOICE_EVENTS,
    INVOICE_PAID,
    INVOICE_RECTIFIED,
    ORDER_CANCELLED,
    ORDER_CREATED,
    ORDER_DELIVERED,
    ORDER_UPDATED,
)

ORDER_EVENTS = [ORDER_CREATED, ORDER_UPDATED, ORDER_CANCELLED, ORDER_DELIVERED]

live("sales_order.order.list", on=ORDER_EVENTS)
# A new order changes no existing one; its invoice paid or rectified changes how it is paid.
live("sales_order.order.get", on=[ORDER_UPDATED, ORDER_CANCELLED, ORDER_DELIVERED, INVOICE_RECTIFIED, INVOICE_PAID])
# The last order of each customer, their cards and what they owe.
live("sales_order.order.customers", on=[*ORDER_EVENTS, *CARD_EVENTS, *INVOICE_EVENTS])
