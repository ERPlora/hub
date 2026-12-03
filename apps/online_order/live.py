"""Live queries of Online orders and the events that re-run them after the COMMIT."""

from live.live_registry import live

from apps.online_order.events import (
    CUSTOMER_ERASED,
    CUSTOMER_ERASED_IN,
    CUSTOMER_REASSIGNED,
    DELIVERY_ZONE_EVENTS,
    ORDER_EVENTS,
    QR_CODE_REGENERATED,
    SETTINGS_UPDATED,
)
from apps.schedule.events import SETTINGS_UPDATED as HOURS_SETTINGS_UPDATED
from apps.schedule.events import WEEK_UPDATED
from apps.table.events import TABLE_EVENTS, ZONE_EVENTS

# A table's code, and each table's number and zone as Tables changes them.
live("online_order.qr_code.list", on=[QR_CODE_REGENERATED, *TABLE_EVENTS, *ZONE_EVENTS])
# The orders waiting, with each table's number and zone and the customer of each one ordered ahead. Erasing a customer
# takes the name in Customers first, and the address when this app reacts to it.
live(
    "online_order.order.list",
    on=[
        *ORDER_EVENTS,
        CUSTOMER_REASSIGNED,
        CUSTOMER_ERASED_IN,
        CUSTOMER_ERASED,
        *TABLE_EVENTS,
        *ZONE_EVENTS,
    ],
)
live("online_order.order.count_pending", on=list(ORDER_EVENTS))
# The settings, with whether the usual week of Schedules is confirmed.
live("online_order.settings.get", on=[SETTINGS_UPDATED, WEEK_UPDATED, HOURS_SETTINGS_UPDATED])
live("online_order.delivery_zone.list", on=list(DELIVERY_ZONE_EVENTS))
