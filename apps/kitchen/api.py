"""Ninja routes of the kitchen app: each route calls exactly one operation and holds no logic.

No path parameters (as ``apps.demo``): a record travels in the input (query string on GET, body on POST),
by its id or as a person says it. The system's own writes (``receive`` and ``sync``, the reactions to
Sales' events) have no route.
"""

from live.ninja import bind, run_operation
from ninja import Query, Router

from apps.kitchen import queries, services
from apps.kitchen.schemas.board import AllDayIn, BoardIn
from apps.kitchen.schemas.fields import StationRefIn, TicketRefIn
from apps.kitchen.schemas.history import LogListIn
from apps.kitchen.schemas.rounds import TicketSendIn
from apps.kitchen.schemas.routing import RoutingClearIn, RoutingListIn, RoutingReplaceIn, RoutingSetIn
from apps.kitchen.schemas.settings import SettingsPatchIn
from apps.kitchen.schemas.stations import StationIn, StationListIn, StationPatchIn, StationPrintersIn
from apps.kitchen.schemas.tickets import (
    ByOrderIn,
    ItemBumpIn,
    ItemRecallIn,
    NoticesIn,
    TicketCancelIn,
    TicketCreateIn,
    TicketListIn,
    TicketRushIn,
)

router = Router(tags=["kitchen"])


# The board


@bind(router, "kitchen.ticket.board", "/kitchen/board")
async def ticket_board(request, params: Query[BoardIn]):
    return await run_operation(request, queries.board.board, params)


@bind(router, "kitchen.ticket.all_day", "/kitchen/all_day")
async def ticket_all_day(request, params: Query[AllDayIn]):
    return await run_operation(request, queries.board.all_day, params)


# Tickets


@bind(router, "kitchen.ticket.list", "/kitchen/tickets")
async def ticket_list(request, params: Query[TicketListIn]):
    return await run_operation(request, queries.tickets.list_tickets, params)


@bind(router, "kitchen.ticket.get", "/kitchen/tickets/detail")
async def ticket_get(request, params: Query[TicketRefIn]):
    return await run_operation(request, queries.tickets.get_ticket, params)


@bind(router, "kitchen.ticket.by_order", "/kitchen/tickets/by_order")
async def ticket_by_order(request, params: Query[ByOrderIn]):
    return await run_operation(request, queries.tickets.tickets_of_order, params)


@bind(router, "kitchen.ticket.notices", "/kitchen/tickets/notices")
async def ticket_notices(request, params: Query[NoticesIn]):
    return await run_operation(request, queries.tickets.notices, params)


@bind(router, "kitchen.ticket.create", "/kitchen/tickets", status=201)
async def ticket_create(request, data: TicketCreateIn):
    return await run_operation(request, services.by_hand.create_ticket, data)


@bind(router, "kitchen.ticket.send", "/kitchen/tickets/send", status=201)
async def ticket_send(request, data: TicketSendIn):
    return await run_operation(request, services.rounds.send, data)


@bind(router, "kitchen.ticket.start", "/kitchen/tickets/start")
async def ticket_start(request, data: TicketRefIn):
    return await run_operation(request, services.journey.start_ticket, data)


@bind(router, "kitchen.ticket.ready", "/kitchen/tickets/ready")
async def ticket_ready(request, data: TicketRefIn):
    return await run_operation(request, services.journey.ready_ticket, data)


@bind(router, "kitchen.ticket.serve", "/kitchen/tickets/serve")
async def ticket_serve(request, data: TicketRefIn):
    return await run_operation(request, services.journey.serve_ticket, data)


@bind(router, "kitchen.ticket.recall", "/kitchen/tickets/recall")
async def ticket_recall(request, data: TicketRefIn):
    return await run_operation(request, services.journey.recall_ticket, data)


@bind(router, "kitchen.ticket.cancel", "/kitchen/tickets/cancel")
async def ticket_cancel(request, data: TicketCancelIn):
    return await run_operation(request, services.journey.cancel_ticket, data)


@bind(router, "kitchen.ticket.delete", "/kitchen/tickets/delete")
async def ticket_delete(request, data: TicketRefIn):
    return await run_operation(request, services.journey.delete_ticket, data)


@bind(router, "kitchen.ticket.set_rush", "/kitchen/tickets/set_rush")
async def ticket_set_rush(request, data: TicketRushIn):
    return await run_operation(request, services.journey.set_rush, data)


@bind(
    router, "kitchen.ticket.reprint", "/kitchen/tickets/reprint",
    description="Prints a kitchen ticket again, as a copy, on its stations' printers. waits_for_device tells whether "
    "it waits in the queue for a device to print it.",
)
async def ticket_reprint(request, data: TicketRefIn):
    return await run_operation(request, services.journey.reprint_ticket, data)


# Dishes


@bind(router, "kitchen.item.bump", "/kitchen/items/bump")
async def item_bump(request, data: ItemBumpIn):
    return await run_operation(request, services.dishes.bump_items, data)


@bind(router, "kitchen.item.recall", "/kitchen/items/recall")
async def item_recall(request, data: ItemRecallIn):
    return await run_operation(request, services.dishes.recall_items, data)


# Stations and routing


@bind(router, "kitchen.station.list", "/kitchen/stations")
async def station_list(request, params: Query[StationListIn]):
    return await run_operation(request, queries.stations.list_stations, params)


@bind(router, "kitchen.station.get", "/kitchen/stations/detail")
async def station_detail(request, params: Query[StationRefIn]):
    return await run_operation(request, queries.stations.get_station, params)


@bind(router, "kitchen.station.printers", "/kitchen/stations/printers")
async def station_printers(request, params: Query[StationPrintersIn]):
    return await run_operation(request, queries.station_printers.list_station_printers, params)


@bind(
    router, "kitchen.station.create", "/kitchen/stations", status=201,
    description="Creates a kitchen station (grill, bar, desserts) with its colour, whether it goes to the screen, to "
    "paper or both, and its printer: the kitchen or bar function prints it on the active printer of that function; "
    "printer_name only for one of the business's printers, by its name as Printing lists it. A new station gets "
    "nothing until products or categories are routed to it (kitchen.routing.replace): whatever has no route goes to no "
    "station.",
)
async def station_create(request, data: StationIn):
    return await run_operation(request, services.stations.create_station, data)


@bind(router, "kitchen.station.update", "/kitchen/stations/update")
async def station_update(request, data: StationPatchIn):
    return await run_operation(request, services.stations.update_station, data)


@bind(router, "kitchen.station.delete", "/kitchen/stations/delete")
async def station_delete(request, data: StationRefIn):
    return await run_operation(request, services.stations.delete_station, data)


@bind(router, "kitchen.routing.list", "/kitchen/routing")
async def routing_list(request, params: Query[RoutingListIn]):
    return await run_operation(request, queries.stations.list_routing, params)


@bind(router, "kitchen.routing.set", "/kitchen/routing")
async def routing_set(request, data: RoutingSetIn):
    return await run_operation(request, services.routing.set_route, data)


@bind(router, "kitchen.routing.clear", "/kitchen/routing/clear")
async def routing_clear(request, data: RoutingClearIn):
    return await run_operation(request, services.routing.clear_route, data)


@bind(
    router, "kitchen.routing.replace", "/kitchen/routing/replace",
    description="Sets everything a station receives at once: exactly the categories and products listed go to it; "
    "what it had and is not listed stops going to it (it goes by its category, or to no station), and what went to "
    "another station moves to it. Both lists go in full, by the ids Inventory gives them. Only the rounds sent from "
    "now on follow it. A station switched off takes nothing new.",
)
async def routing_replace(request, data: RoutingReplaceIn):
    return await run_operation(request, services.routing.replace_routing, data)


@bind(router, "kitchen.routing.catalog", "/kitchen/routing/catalog")
async def routing_catalog(request):
    return await run_operation(request, queries.stations.routing_catalog)


# Settings and history


@bind(router, "kitchen.settings.get", "/kitchen/settings")
async def settings_get(request):
    return await run_operation(request, queries.settings.get_settings)


@bind(router, "kitchen.settings.update", "/kitchen/settings")
async def settings_update(request, data: SettingsPatchIn):
    return await run_operation(request, services.settings.update_settings, data)


@bind(router, "kitchen.log.list", "/kitchen/log")
async def log_list(request, params: Query[LogListIn]):
    return await run_operation(request, queries.history.list_log, params)
