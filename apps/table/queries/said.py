"""What a write of Tables takes by the words a person said, found as that write finds it (BASE-F97): the table a party
sits at or a hold holds, the zone a new table goes in or a table moves to, the table a check moves to, the check another
joins and the customer put on a check. The assistant's card names what each one finds, and the write checks them with
the same read before its card: words several records fit, or none, draw no card and the model asks which one. No tool
and no route: each read takes its data by the names its writes give them."""

from live.context import OperationContext
from live.operations import INTERNAL, get, operation
from live.permissions import refusal

from apps.customer.queries.reads import find_customer
from apps.table.models import Table, Zone
from apps.table.schemas.said import (
    CustomerSaidIn,
    DestinationSaidIn,
    FoundOut,
    MergeTargetSaidIn,
    NewZoneSaidIn,
    TableFoundOut,
    TableSaidIn,
    ZoneSaidIn,
)
from .floor import table_label
from .lookups import find_session, find_table, find_zone
from .sessions import check_label

NOTHING_SAID = {"id": None, "name": ""}


def found_table(table: Table) -> dict:
    """A table found by the words said: its id, its name with its zone («4 (Terrace)») and its zone's name."""
    return {"id": table.pk, "label": table_label(table), "zone_name": table.zone.name if table.zone_id else None}


def _zone(zone: Zone | None) -> dict:
    return NOTHING_SAID if zone is None else {"id": zone.pk, "name": zone.name}


@operation(
    "table.table.find",
    kind="query",
    permission="table.view_table",
    input=TableSaidIn,
    output=TableFoundOut,
    ai=INTERNAL,
)
def find_said_table(ctx: OperationContext, data: TableSaidIn) -> dict:
    """The table a party is seated at, a parked check sits at again or a hold holds."""
    return found_table(find_table(data.table_id, data.table, data.zone))


@operation(
    "table.session.destination",
    kind="query",
    permission="table.view_table",
    input=DestinationSaidIn,
    output=TableFoundOut,
    ai=INTERNAL,
)
def find_destination(ctx: OperationContext, data: DestinationSaidIn) -> dict:
    """The table a check moves to."""
    return found_table(find_table(data.to_table_id, data.to_table, data.to_zone))


@operation(
    "table.session.merge_target",
    kind="query",
    permission="table.view_table",
    input=MergeTargetSaidIn,
    output=TableFoundOut,
    ai=INTERNAL,
)
def find_merge_target(ctx: OperationContext, data: MergeTargetSaidIn) -> dict:
    """The check another one joins: by its own id, else the table whose check stays."""
    if data.into_session_id is not None:
        session = find_session(data.into_session_id, None)
        zone = session.table.zone if session.table_id and session.table.zone_id else None
        return {"id": session.pk, "label": check_label(session), "zone_name": zone.name if zone else None}
    return found_table(find_table(data.into_table_id, data.into_table, data.into_zone))


@operation(
    "table.zone.find",
    kind="query",
    permission="table.view_zone",
    input=ZoneSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_zone(ctx: OperationContext, data: ZoneSaidIn) -> dict:
    """The zone new tables go in; none said, none (they go in no zone)."""
    said = data.zone_id is not None or data.zone
    return _zone(find_zone(data.zone_id, data.zone) if said else None)


@operation(
    "table.table.new_zone",
    kind="query",
    permission="table.view_zone",
    input=NewZoneSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_new_zone(ctx: OperationContext, data: NewZoneSaidIn) -> dict:
    """The zone a table moves to; none said, none (it stays where it is)."""
    said = data.move_to_zone_id is not None or data.move_to_zone
    return _zone(find_zone(data.move_to_zone_id, data.move_to_zone) if said else None)


@operation(
    "table.session.customer",
    kind="query",
    permission="table.view_session",
    input=CustomerSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_customer(ctx: OperationContext, data: CustomerSaidIn) -> dict:
    """The customer put on a check as it is seated; none said, none."""
    if data.customer_id is None and not data.customer:
        return NOTHING_SAID
    # Seating leaves out a customer Customers refuses to put on the check, and seats: whoever may not put one hears it
    # here, before any card names a customer.
    may_put = get("customer.order.link").permission
    if not ctx.has(may_put):
        raise refusal(may_put)
    customer = find_customer(ctx, data.customer_id, data.customer)
    return {"id": customer.pk, "name": customer.name}
