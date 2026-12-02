"""Ninja routes of Online orders: each route calls exactly one operation and holds no logic."""

from live.ninja import bind, run_operation
from ninja import Query, Router

from apps.online_order import queries, services
from apps.online_order.schemas import OrderListIn, OrderRefIn, SettingsIn, TableCodeListIn
from apps.table.schemas.tables import TableRefIn

router = Router(tags=["online_order"])


@bind(router, "online_order.qr_code.list", "/online_order/qr_codes")
async def qr_code_list(request, params: Query[TableCodeListIn]):
    return await run_operation(request, queries.list_qr_codes, params)


@bind(router, "online_order.qr_code.regenerate", "/online_order/qr_codes/regenerate")
async def qr_code_regenerate(request, data: TableRefIn):
    return await run_operation(request, services.regenerate_qr_code, data)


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
