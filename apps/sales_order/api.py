"""Ninja routes of Sales orders: each route calls exactly one operation and holds no logic. The order travels in the
input (query string on GET, body on POST), never in the path."""

from live.ninja import bind, run_operation
from ninja import Query, Router

from apps.sales_order import queries, services
from apps.sales_order.schemas.catalog import CatalogIn, PricesIn, UsualIn
from apps.sales_order.schemas.customers import CustomersIn
from apps.sales_order.schemas.orders import DeliverIn, OrderIn, OrderListIn, OrderPatchIn, OrderRefIn

router = Router(tags=["sales_order"])


@bind(router, "sales_order.order.list", "/sales_order/orders")
async def order_list(request, params: Query[OrderListIn]):
    return await run_operation(request, queries.orders.list_orders, params)


@bind(router, "sales_order.order.get", "/sales_order/orders/detail")
async def order_get(request, params: Query[OrderRefIn]):
    return await run_operation(request, queries.orders.get_order, params)


@bind(router, "sales_order.order.customers", "/sales_order/customers")
async def order_customers(request, params: Query[CustomersIn]):
    return await run_operation(request, queries.customers.customers, params)


@bind(router, "sales_order.order.usual", "/sales_order/usual")
async def order_usual(request, params: Query[UsualIn]):
    return await run_operation(request, queries.catalog.usual, params)


@bind(router, "sales_order.order.catalog", "/sales_order/catalog")
async def order_catalog(request, params: Query[CatalogIn]):
    return await run_operation(request, queries.catalog.catalog, params)


@bind(router, "sales_order.order.prices", "/sales_order/prices")
async def order_prices(request, params: Query[PricesIn]):
    return await run_operation(request, queries.catalog.prices, params)


@bind(router, "sales_order.order.create", "/sales_order/orders", status=201)
async def order_create(request, data: OrderIn):
    return await run_operation(request, services.orders.create_order, data)


@bind(router, "sales_order.order.update", "/sales_order/orders/update")
async def order_update(request, data: OrderPatchIn):
    return await run_operation(request, services.orders.update_order, data)


@bind(router, "sales_order.order.cancel", "/sales_order/orders/cancel")
async def order_cancel(request, data: OrderRefIn):
    return await run_operation(request, services.orders.cancel_order, data)


@bind(router, "sales_order.order.deliver", "/sales_order/orders/deliver")
async def order_deliver(request, data: DeliverIn):
    return await run_operation(request, services.delivery.deliver_order, data)
