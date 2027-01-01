"""The groups (MODIFIER-F01, F03): their list, one group, and the Inventory category a group applies to."""

from django.db.models.functions import Lower
from live.context import OperationContext
from live.operations import operation

from apps.inventory.queries.reads import find_category
from apps.modifier.schemas.fields import Page
from apps.modifier.schemas.groups import GroupListIn, GroupOut, GroupRefIn
from apps.modifier.schemas.links import CategoryRefIn, CategoryRefOut
from base.ordering import list_order_for
from base.text_search import contains_text

from .reads import _page, find_group, group_row, groups_with_counts

_GROUP_ORDER = {
    "name": [Lower("name"), "id"],
    "sort_order": ["sort_order", Lower("name"), "id"],
    "min_choices": ["min_choices", Lower("name"), "id"],
    "max_choices": ["max_choices", Lower("name"), "id"],
    "option_count": ["option_count", Lower("name"), "id"],
    "link_count": ["link_count", Lower("name"), "id"],
}


@operation(
    "modifier.group.list",
    kind="query",
    permission="modifier.view",
    input=GroupListIn,
    output=Page[GroupOut],
    expose_api=True,
)
def list_groups(ctx: OperationContext, params: GroupListIn) -> dict:
    """Lists the modifier groups, a page at a time, with their rule, how many options they have and how many products
    and categories they apply to. Filters by name and by required or optional."""
    groups = groups_with_counts()
    if params.search:
        groups = groups.filter(contains_text(params.search, "name", "kitchen_name"))
    if params.name:
        groups = groups.filter(contains_text(params.name, "name"))
    if params.required is not None:
        groups = (
            groups.filter(min_choices__gte=1)
            if params.required
            else groups.filter(min_choices=0)
        )
    return _page(
        groups.order_by(*list_order_for(params.sort, columns=_GROUP_ORDER)), params, group_row
    )


@operation(
    "modifier.group.get",
    kind="query",
    permission="modifier.view",
    input=GroupRefIn,
    output=GroupOut,
    expose_api=True,
)
def get_group(ctx: OperationContext, data: GroupRefIn) -> dict:
    """Reads one modifier group, by its id or its name, with its rule: minimum and maximum choices and whether an option
    may repeat."""
    return group_row(find_group(data.id, data.group, rows=groups_with_counts()))


@operation(
    "modifier.category.get",
    kind="query",
    permission="modifier.view",
    input=CategoryRefIn,
    output=CategoryRefOut,
    expose_api=True,
)
def get_category(ctx: OperationContext, data: CategoryRefIn) -> dict:
    """Reads an Inventory category by its id, or finds it by its name, as the list of what a modifier group applies to
    names it."""
    category = find_category(data.id, data.category)
    return {"id": category.id, "name": category.name}
