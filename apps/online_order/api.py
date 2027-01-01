"""Ninja routes of Online orders: each route calls exactly one operation and holds no logic."""

from live.ninja import bind, run_operation
from ninja import Query, Router

from apps.online_order import queries, services
from apps.online_order.schemas import (
    OrderListIn,
    OrderRefIn,
    SettingsIn,
    TableCodeListIn,
)
from apps.online_order.schemas.delivery_zones import (
    DeliveryZoneIn,
    DeliveryZoneListIn,
    DeliveryZonePatchIn,
    DeliveryZoneRefIn,
)
from apps.online_order.schemas.qr_cards import TableQrCardsIn
from apps.online_order.schemas.said import QrTableRefIn
from base.qr import QR_OPENAPI, QrFileIn, served

router = Router(tags=["online_order"])


@bind(router, "online_order.qr_code.list", "/online_order/qr_codes")
async def qr_code_list(request, params: Query[TableCodeListIn]):
    return await run_operation(request, queries.list_qr_codes, params)


@bind(router, "online_order.qr_code.regenerate", "/online_order/qr_codes/regenerate")
async def qr_code_regenerate(request, data: QrTableRefIn):
    return await run_operation(request, services.regenerate_qr_code, data)


@bind(router, "online_order.pickup.qr", "/online_order/pickup/qr", openapi_extra=QR_OPENAPI)
async def pickup_qr(request, params: Query[QrFileIn]):
    return served(request, await run_operation(request, queries.pickup_qr.pickup_qr, params))


@bind(router, "online_order.qr_code.pdf", "/online_order/qr_codes/pdf")
async def qr_code_pdf(request, params: Query[TableQrCardsIn]):
    return await run_operation(request, queries.qr_cards.tables_qr_pdf, params)


@bind(
    router, "online_order.qr_code.print", "/online_order/qr_codes/print",
    description="Sends a table's QR card to the business's receipt machine, as a ticket: what scanning does, the QR "
    "of the table's ordering page, the table and its zone. The table goes by its id or its name, with its zone if it "
    "repeats. Without a QR yet, or with nowhere to send it (its app off, no receipt machine), it fails with the reason "
    "and nothing comes out. waits_for_device tells whether it waits in the queue for a device to print it.",
)
async def qr_code_print(request, data: QrTableRefIn):
    return await run_operation(request, services.qr_print.print_qr_code, data)


@bind(router, "online_order.order.list", "/online_order/orders")
async def order_list(request, params: Query[OrderListIn]):
    return await run_operation(request, queries.list_orders, params)


@bind(router, "online_order.order.count_pending", "/online_order/orders/count_pending")
async def order_count_pending(request):
    return await run_operation(request, queries.count_pending)


@bind(router, "online_order.order.accept", "/online_order/orders/accept")
async def order_accept(request, data: OrderRefIn):
    return await run_operation(request, services.accept_order, data)


@bind(router, "online_order.order.reject", "/online_order/orders/reject")
async def order_reject(request, data: OrderRefIn):
    return await run_operation(request, services.reject_order, data)


@bind(router, "online_order.settings.get", "/online_order/settings")
async def settings_get(request):
    return await run_operation(request, queries.get_settings)


@bind(router, "online_order.settings.update", "/online_order/settings")
async def settings_update(request, data: SettingsIn):
    return await run_operation(request, services.update_settings, data)


@bind(router, "online_order.delivery_zone.list", "/online_order/delivery_zones")
async def delivery_zone_list(request, params: Query[DeliveryZoneListIn]):
    return await run_operation(request, queries.delivery_zones.list_delivery_zones, params)


@bind(router, "online_order.delivery_zone.create", "/online_order/delivery_zones", status=201)
async def delivery_zone_create(request, data: DeliveryZoneIn):
    return await run_operation(request, services.delivery_zones.create_delivery_zone, data)


@bind(router, "online_order.delivery_zone.update", "/online_order/delivery_zones/update")
async def delivery_zone_update(request, data: DeliveryZonePatchIn):
    return await run_operation(request, services.delivery_zones.update_delivery_zone, data)


@bind(router, "online_order.delivery_zone.delete", "/online_order/delivery_zones/delete")
async def delivery_zone_delete(request, data: DeliveryZoneRefIn):
    return await run_operation(request, services.delivery_zones.delete_delivery_zone, data)
