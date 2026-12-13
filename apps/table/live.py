"""Live queries of the table app and the events that re-run them after the COMMIT.

The floor is live (TABLE-F09): a table's status is computed when read from its checks, its block, its holds and the
order from its QR that waits (Online orders, read by name), so everything that changes one of them re-runs the plan —
this app's own writes, Sales charging or voiding a table's check (the read itself sees what Sales did, before the relay
delivers it), a line that changes what an occupied table has run up (TABLE-F33), Customers putting a card on a check or
erasing it, and an order from a table's QR that arrives or is decided.
"""

from live.live_registry import live

from apps.table.events import (
    BILL_EVENTS,
    CUSTOMER_EVENTS,
    HOLD_EVENTS,
    ONLINE_ORDER_EVENTS,
    SALE_EVENTS,
    SESSION_DELETED,
    SESSION_EVENTS,
    SESSION_OPENED,
    SETTINGS_UPDATED,
    TABLE_EVENTS,
    ZONE_EVENTS,
)

#: Every table of the plan: its box, its zone, its status (checks, block, holds), its bill, its customer.
FLOOR = [
    *TABLE_EVENTS,
    *ZONE_EVENTS,
    *HOLD_EVENTS,
    *SESSION_EVENTS,
    *SALE_EVENTS,
    *BILL_EVENTS,
    *CUSTOMER_EVENTS,
    *ONLINE_ORDER_EVENTS,
]
#: The checks of the room: their table and zone, their status and what Sales charged, their customer.
CHECKS = [*SESSION_EVENTS, *TABLE_EVENTS, *ZONE_EVENTS, *SALE_EVENTS, *CUSTOMER_EVENTS]
#: A zone counts its tables and the free ones.
ZONES = [*ZONE_EVENTS, *TABLE_EVENTS, *HOLD_EVENTS, *SESSION_EVENTS, *SALE_EVENTS, *ONLINE_ORDER_EVENTS]

live("table.zone.list", on=ZONES)
live("table.zone.get", on=ZONES)
live("table.table.list", on=FLOOR)
live("table.table.get", on=FLOOR)
live("table.session.list", on=CHECKS)
live("table.session.get", on=CHECKS)
live("table.session.by_order", on=CHECKS)
live("table.waiter.list", on=[SESSION_OPENED, SESSION_DELETED])
live("table.floor.status", on=[*TABLE_EVENTS, *ZONE_EVENTS])
live("table.settings.get", on=[SETTINGS_UPDATED])
