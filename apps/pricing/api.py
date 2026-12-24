"""Ninja routes of the pricing app: each route calls exactly one operation and holds no logic.

No path parameters (as ``apps.demo``): an id travels in the input, because a route takes one parameter,
the operation's input. The reactions to other apps' events (``pricing.catalog.forget_*`` and
``pricing.catalog.refresh_service``) have no route: only the platform runs them.
"""

from live.ninja import bind, run_operation
from ninja import Query, Router

from apps.pricing import queries, services
from apps.pricing.schemas.catalog import CatalogRefIn
from apps.pricing.schemas.price_lists import (
    PriceListDefaultIn,
    PriceListIn,
    PriceListListIn,
    PriceListPatchIn,
    PriceListRefIn,
)
from apps.pricing.schemas.prices import PriceItemIdIn, PriceItemIn, PriceItemListIn, PriceItemPatchIn, PriceItemRefIn
from apps.pricing.schemas.resolution import ResolveIn
from apps.pricing.schemas.rules import RuleIn, RuleListIn, RulePatchIn, RuleRefIn

router = Router(tags=["pricing"])


# Price lists


@bind(router, "pricing.price_list.list", "/pricing/price_lists")
async def price_list_list(request, params: Query[PriceListListIn]):
    return await run_operation(request, queries.price_lists.list_price_lists, params)


@bind(router, "pricing.price_list.get", "/pricing/price_lists/detail")
async def price_list_get(request, params: Query[PriceListRefIn]):
    return await run_operation(request, queries.price_lists.get_price_list, params)


@bind(router, "pricing.price_list.create", "/pricing/price_lists", status=201)
async def price_list_create(request, data: PriceListIn):
    return await run_operation(request, services.price_lists.create_price_list, data)


@bind(router, "pricing.price_list.update", "/pricing/price_lists/update")
async def price_list_update(request, data: PriceListPatchIn):
    return await run_operation(request, services.price_lists.update_price_list, data)


@bind(router, "pricing.price_list.set_default", "/pricing/price_lists/set_default")
async def price_list_set_default(request, data: PriceListDefaultIn):
    return await run_operation(request, services.price_lists.set_default_price_list, data)


@bind(router, "pricing.price_list.deactivate", "/pricing/price_lists/deactivate")
async def price_list_deactivate(request, data: PriceListRefIn):
    return await run_operation(request, services.price_lists.deactivate_price_list, data)


@bind(router, "pricing.price_list.activate", "/pricing/price_lists/activate")
async def price_list_activate(request, data: PriceListRefIn):
    return await run_operation(request, services.price_lists.activate_price_list, data)


@bind(router, "pricing.price_list.delete", "/pricing/price_lists/delete")
async def price_list_delete(request, data: PriceListRefIn):
    return await run_operation(request, services.price_lists.delete_price_list, data)


# Prices


@bind(router, "pricing.price_item.list", "/pricing/price_items")
async def price_item_list(request, params: Query[PriceItemListIn]):
    return await run_operation(request, queries.prices.list_price_items, params)


@bind(router, "pricing.price_item.get", "/pricing/price_items/detail")
async def price_item_get(request, params: Query[PriceItemIdIn]):
    return await run_operation(request, queries.prices.get_price_item, params)


@bind(router, "pricing.price_item.add", "/pricing/price_items", status=201)
async def price_item_add(request, data: PriceItemIn):
    return await run_operation(request, services.prices.add_price_item, data)


@bind(router, "pricing.price_item.update", "/pricing/price_items/update")
async def price_item_update(request, data: PriceItemPatchIn):
    return await run_operation(request, services.prices.update_price_item, data)


@bind(
    router, "pricing.price_item.remove", "/pricing/price_items/remove",
    description="Removes a price from a price list: by its id, or by the list (code or name), the product (SKU or "
    "name) or the service (name) and its from quantity (1 if not given). It answers what the article costs on that "
    "list now, read after removing it: price_now in cents, from the list price_now_list or, when that is null, the "
    "catalog's (price_now null: not known).",
)
async def price_item_remove(request, data: PriceItemRefIn):
    return await run_operation(request, services.prices.remove_price_item, data)


# Rules


@bind(router, "pricing.rule.list", "/pricing/rules")
async def rule_list(request, params: Query[RuleListIn]):
    return await run_operation(request, queries.rules.list_rules, params)


@bind(router, "pricing.rule.get", "/pricing/rules/detail")
async def rule_get(request, params: Query[RuleRefIn]):
    return await run_operation(request, queries.rules.get_rule, params)


@bind(router, "pricing.rule.create", "/pricing/rules", status=201)
async def rule_create(request, data: RuleIn):
    return await run_operation(request, services.rules.create_rule, data)


@bind(router, "pricing.rule.update", "/pricing/rules/update")
async def rule_update(request, data: RulePatchIn):
    return await run_operation(request, services.rules.update_rule, data)


@bind(router, "pricing.rule.deactivate", "/pricing/rules/deactivate")
async def rule_deactivate(request, data: RuleRefIn):
    return await run_operation(request, services.rules.deactivate_rule, data)


@bind(router, "pricing.rule.activate", "/pricing/rules/activate")
async def rule_activate(request, data: RuleRefIn):
    return await run_operation(request, services.rules.activate_rule, data)


@bind(router, "pricing.rule.delete", "/pricing/rules/delete")
async def rule_delete(request, data: RuleRefIn):
    return await run_operation(request, services.rules.delete_rule, data)


# The price of a line


@bind(
    router, "pricing.price.resolve", "/pricing/prices/resolve",
    description="The price of a line: the product (by its name or SKU) or the service (by its name) and, when known, "
    "the customer (name, phone or email), the quantity and the moment. It answers the catalog price, the price that "
    "applies and the price list it comes from (the general list or the customer's group's; the lowest wins), the "
    "automatic discount of the best rule and the total, in cents. It changes nothing.",
)
async def price_resolve(request, params: Query[ResolveIn]):
    return await run_operation(request, queries.resolution.resolve_price, params)


# What a price or a rule points at in another app


@bind(router, "pricing.catalog.get", "/pricing/catalog/detail")
async def catalog_get(request, params: Query[CatalogRefIn]):
    return await run_operation(request, queries.catalog.get_catalog_record, params)
