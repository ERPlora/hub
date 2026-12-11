"""The tables with an order from their QR that waits to be accepted (Online orders, ONLINE_ORDER-F05): the floor paints
them Occupied (TABLE-F09). Tables does not require Online orders: it asks it by the name of its operation while the app
is on in the business, and as the business, so the floor says the same to whoever reads it."""

from live.context import Scope, system_context

from base.apps_on import active_apps
from base.operations import call

ONLINE_ORDERS = "online_order"
WAITING_TABLES = "online_order.order.waiting_tables"


def waiting_tables(scope: Scope) -> frozenset:
    """The ids of the tables of ``scope``'s business with an order from their QR that waits; none with the app off."""
    if ONLINE_ORDERS not in active_apps(scope):
        return frozenset()
    return frozenset(call(system_context(scope), WAITING_TABLES, {}).table_ids)
