"""Ninja routes of the modifier app: each route calls exactly one operation and holds no logic.

No path parameters: a group, an option or a link travels in the input (query string on GET, body on
POST), by its id or as a person names it, because a route takes one parameter, the operation's input.
The reactions to Inventory's events (``modifier.link.drop_product``/``drop_category``) have no route:
only the platform runs them.
"""

from live.ninja import bind, run_operation
from ninja import Query, Router

from apps.modifier import queries, services
from apps.modifier.schemas.groups import GroupIn, GroupListIn, GroupPatchIn, GroupRefIn
from apps.modifier.schemas.links import CategoryRefIn, LinkCatalogIn, LinkIn, LinkListIn, LinkRefIn, LinkReplaceIn
from apps.modifier.schemas.options import OptionIn, OptionListIn, OptionPatchIn, OptionRefIn
from apps.modifier.schemas.till import ResolveIn, TargetIn

router = Router(tags=["modifier"])


# Groups


@bind(router, "modifier.group.list", "/modifier/groups")
async def group_list(request, params: Query[GroupListIn]):
    return await run_operation(request, queries.groups.list_groups, params)


@bind(router, "modifier.group.get", "/modifier/groups/detail")
async def group_detail(request, params: Query[GroupRefIn]):
    return await run_operation(request, queries.groups.get_group, params)


@bind(router, "modifier.group.for_target", "/modifier/groups/for_target")
async def group_for_target(request, params: Query[TargetIn]):
    return await run_operation(request, queries.till.for_target, params)


@bind(router, "modifier.group.create", "/modifier/groups", status=201)
async def group_create(request, data: GroupIn):
    return await run_operation(request, services.groups.create_group, data)


@bind(router, "modifier.group.update", "/modifier/groups/update")
async def group_update(request, data: GroupPatchIn):
    return await run_operation(request, services.groups.update_group, data)


@bind(router, "modifier.group.delete", "/modifier/groups/delete")
async def group_delete(request, data: GroupRefIn):
    return await run_operation(request, services.groups.delete_group, data)


# Options


@bind(router, "modifier.option.list", "/modifier/options")
async def option_list(request, params: Query[OptionListIn]):
    return await run_operation(request, queries.options.list_options, params)


@bind(router, "modifier.option.get", "/modifier/options/detail")
async def option_get(request, params: Query[OptionRefIn]):
    return await run_operation(request, queries.options.get_option, params)


@bind(router, "modifier.option.create", "/modifier/options", status=201)
async def option_create(request, data: OptionIn):
    return await run_operation(request, services.options.create_option, data)


@bind(router, "modifier.option.update", "/modifier/options/update")
async def option_update(request, data: OptionPatchIn):
    return await run_operation(request, services.options.update_option, data)


@bind(router, "modifier.option.delete", "/modifier/options/delete")
async def option_delete(request, data: OptionRefIn):
    return await run_operation(request, services.options.delete_option, data)


@bind(router, "modifier.category.get", "/modifier/categories/detail")
async def category_get(request, params: Query[CategoryRefIn]):
    return await run_operation(request, queries.groups.get_category, params)


# Links


@bind(router, "modifier.link.list", "/modifier/links")
async def link_list(request, params: Query[LinkListIn]):
    return await run_operation(request, queries.links.list_links, params)


@bind(router, "modifier.link.get", "/modifier/links/detail")
async def link_get(request, params: Query[LinkRefIn]):
    return await run_operation(request, queries.links.get_link, params)


@bind(router, "modifier.link.attach", "/modifier/links/attach", status=201)
async def link_attach(request, data: LinkIn):
    return await run_operation(request, services.links.attach_link, data)


@bind(router, "modifier.link.detach", "/modifier/links/detach")
async def link_detach(request, data: LinkRefIn):
    return await run_operation(request, services.links.detach_link, data)


@bind(router, "modifier.link.catalog", "/modifier/links/catalog")
async def link_catalog(request, params: Query[LinkCatalogIn]):
    return await run_operation(request, queries.links.link_catalog, params)


@bind(router, "modifier.link.replace", "/modifier/links/replace")
async def link_replace(request, data: LinkReplaceIn):
    return await run_operation(request, services.links.replace_links, data)


# The till's valuation of what was chosen


@bind(router, "modifier.selection.resolve", "/modifier/selections/resolve")
async def selection_resolve(request, params: Query[ResolveIn]):
    return await run_operation(request, queries.till.resolve_selection, params)
