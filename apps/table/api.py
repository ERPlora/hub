"""Ninja routes of the table app: each route calls exactly one operation and holds no logic.

No path parameters (as ``apps.demo``): a record travels in the input (query string on GET, body on
POST), by its id or as a person says it. The platform's own writes (``close_by_order``, the holds'
sweep and the reactions to Reservations and Customers) have no route.
"""

from live.ninja import bind, run_operation
from ninja import Query, Router

from apps.table import queries, services
from apps.table.schemas.holds import HoldByReservationIn, HoldListIn, HoldPlaceIn, HoldRefIn, HoldReleaseIn
from apps.table.schemas.sessions import (
    ByIdIn,
    ByOrderIn,
    LineRefIn,
    SessionCloseIn,
    SessionGuestsIn,
    SessionLinkOrderIn,
    SessionListIn,
    SessionMergeIn,
    SessionOpenIn,
    SessionRefIn,
    SessionRestoreIn,
    SessionSplitIn,
    SessionTransferIn,
)
from apps.table.schemas.settings import SettingsIn
from apps.table.schemas.tables import TableBulkIn, TableIn, TableListIn, TableMoveIn, TablePatchIn, TableRefIn
from apps.table.schemas.waiters import WaiterListIn
from apps.table.schemas.zones import ZoneIn, ZoneListIn, ZonePatchIn, ZoneRefIn

router = Router(tags=["table"])


# Zones


@bind(router, "table.zone.list", "/table/zones")
async def zone_list(request, params: Query[ZoneListIn]):
    return await run_operation(request, queries.zones.list_zones, params)


@bind(router, "table.zone.get", "/table/zones/detail")
async def zone_get(request, params: Query[ZoneRefIn]):
    return await run_operation(request, queries.zones.get_zone, params)


@bind(router, "table.zone.create", "/table/zones", status=201)
async def zone_create(request, data: ZoneIn):
    return await run_operation(request, services.zones.create_zone, data)


@bind(router, "table.zone.update", "/table/zones/update")
async def zone_update(request, data: ZonePatchIn):
    return await run_operation(request, services.zones.update_zone, data)


@bind(router, "table.zone.delete", "/table/zones/delete")
async def zone_delete(request, data: ZoneRefIn):
    return await run_operation(request, services.zones.delete_zone, data)


# Tables


@bind(router, "table.table.list", "/table/tables")
async def table_list(request, params: Query[TableListIn]):
    return await run_operation(request, queries.tables.list_tables, params)


@bind(router, "table.table.get", "/table/tables/detail")
async def table_get(request, params: Query[TableRefIn]):
    return await run_operation(request, queries.tables.get_table, params)


@bind(router, "table.table.create", "/table/tables", status=201)
async def table_create(request, data: TableIn):
    return await run_operation(request, services.tables.create_table, data)


@bind(router, "table.table.bulk_create", "/table/tables/bulk_create", status=201)
async def table_bulk_create(request, data: TableBulkIn):
    return await run_operation(request, services.tables.bulk_create_tables, data)


@bind(router, "table.table.update", "/table/tables/update")
async def table_update(request, data: TablePatchIn):
    return await run_operation(request, services.tables.update_table, data)


@bind(router, "table.table.move", "/table/tables/move")
async def table_move(request, data: TableMoveIn):
    return await run_operation(request, services.tables.move_table, data)


@bind(router, "table.table.delete", "/table/tables/delete")
async def table_delete(request, data: TableRefIn):
    return await run_operation(request, services.tables.delete_table, data)


# Table checks


@bind(router, "table.session.list", "/table/sessions")
async def session_list(request, params: Query[SessionListIn]):
    return await run_operation(request, queries.sessions.list_sessions, params)


@bind(router, "table.session.get", "/table/sessions/detail")
async def session_get(request, params: Query[SessionRefIn]):
    return await run_operation(request, queries.sessions.get_session, params)


@bind(router, "table.session.by_order", "/table/sessions/by_order")
async def session_by_order(request, params: Query[ByOrderIn]):
    return await run_operation(request, queries.sessions.sessions_by_order, params)


@bind(router, "table.session.line", "/table/sessions/line")
async def session_line(request, params: Query[LineRefIn]):
    return await run_operation(request, queries.sessions.get_line, params)


@bind(
    router, "table.session.open", "/table/sessions/open", status=201,
    description="Seats a party at a free or reserved table: its check opens in Sales with the table's title. Without "
    "guests, the reservation's or the table's seats. order_id brings an open or parked check of Sales to the table. At a "
    "table reservations hold, reservation_id says whose party it is and walk_in that it has no reservation.",
)
async def session_open(request, data: SessionOpenIn):
    return await run_operation(request, services.seating.open_session, data)


@bind(router, "table.session.close", "/table/sessions/close")
async def session_close(request, data: SessionCloseIn):
    return await run_operation(request, services.seating.close_session, data)


@bind(
    router, "table.session.transfer", "/table/sessions/transfer",
    description="Moves a table's check to a free or reserved table: the same check of Sales with that table's title, its guests, "
    "waiter and notes; the old table frees if nothing else sits there. At a table "
    "reservations hold, reservation_id says whose party it is and walk_in that it has no reservation.",
)
async def session_transfer(request, data: SessionTransferIn):
    return await run_operation(request, services.seating.transfer_session, data)


@bind(router, "table.session.merge", "/table/sessions/merge")
async def session_merge(request, data: SessionMergeIn):
    return await run_operation(request, services.joining.merge_session, data)


@bind(router, "table.session.split", "/table/sessions/split")
async def session_split(request, data: SessionSplitIn):
    return await run_operation(request, services.joining.split_session, data)


@bind(router, "table.session.set_guests", "/table/sessions/set_guests")
async def session_set_guests(request, data: SessionGuestsIn):
    return await run_operation(request, services.check_changes.set_guests, data)


@bind(router, "table.session.park", "/table/sessions/park")
async def session_park(request, data: SessionRefIn):
    return await run_operation(request, services.check_changes.park_session, data)


@bind(
    router, "table.session.restore", "/table/sessions/restore",
    description="Seats a parked check at a free table again, with its guests, waiter and opening time; its check of "
    "Sales takes the table's title. The parked check goes by its id, from table.session.list (status=parked). At a table "
    "reservations hold, reservation_id says whose party it is and walk_in that it has no reservation.",
)
async def session_restore(request, data: SessionRestoreIn):
    return await run_operation(request, services.check_changes.restore_session, data)


@bind(
    router, "table.session.link_order", "/table/sessions/link_order",
    description="Links an open check of Sales (opened apart, at the till or the bar) to a table's open check that has "
    "none yet; it takes the table's title. The check of Sales goes by its id, from sale.order.list; at a table with "
    "two checks, the table's check goes by its own, from table.table.get. A party at a free table with a check of the "
    "till is seated with table.session.open.",
)
async def session_link_order(request, data: SessionLinkOrderIn):
    return await run_operation(request, services.check_changes.link_order, data)


@bind(
    router, "table.session.delete", "/table/sessions/delete",
    description="Deletes a finished table check from the history (an open or parked one is refused). It is kept as "
    "deleted, with its trail through the tables. It goes by its id, from table.session.list (status=closed).",
)
async def session_delete(request, data: ByIdIn):
    return await run_operation(request, services.check_changes.delete_session, data)


# Waiters, floor and settings


@bind(router, "table.waiter.list", "/table/waiters")
async def waiter_list(request, params: Query[WaiterListIn]):
    return await run_operation(request, queries.waiters.list_waiters, params)


@bind(router, "table.floor.status", "/table/floor/status")
async def floor_status(request):
    return await run_operation(request, queries.floor_plan.floor_status)


@bind(router, "table.settings.get", "/table/settings")
async def settings_get(request):
    return await run_operation(request, queries.settings.get_settings)


@bind(router, "table.settings.update", "/table/settings")
async def settings_update(request, data: SettingsIn):
    return await run_operation(request, services.settings.update_settings, data)


# Holds


@bind(router, "table.hold.list", "/table/holds")
async def hold_list(request, params: Query[HoldListIn]):
    return await run_operation(request, queries.holds.list_holds, params)


@bind(router, "table.hold.by_reservation", "/table/holds/by_reservation")
async def hold_by_reservation(request, params: Query[HoldByReservationIn]):
    return await run_operation(request, queries.holds.hold_by_reservation, params)


@bind(router, "table.hold.find", "/table/holds/find")
async def hold_find(request, params: Query[HoldRefIn]):
    return await run_operation(request, queries.holds.find_hold, params)


@bind(router, "table.hold.place", "/table/holds", status=201)
async def hold_place(request, data: HoldPlaceIn):
    return await run_operation(request, services.holds.place_hold, data)


@bind(
    router, "table.hold.release", "/table/holds/release",
    description="Releases a table set aside, by the hold's reference (table.hold.list gives those set aside by hand): "
    "its name is forgotten.",
)
async def hold_release(request, data: HoldReleaseIn):
    return await run_operation(request, services.holds.release_hold, data)
