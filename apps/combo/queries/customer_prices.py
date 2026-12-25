"""The menus at the prices a customer pays, as a public page announces them (COMBO-F17, ONLINE_ORDER-F03).

While the business's prices do not carry the VAT, a menu billed per dish has no rate of its own: its VAT depends on what
is picked. It is announced with the first choices on offer, as many as each course asks: its price and each supplement
are split among them as the till splits the menu (``lines``) and each part carries its dish's VAT. What another pick
comes to is said by the order itself."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.combo.models import Combo
from apps.combo.schemas.customer import CustomerComboPage, ForCustomerIn
from base import images
from base.consumer_prices import Totaller, consumer_total

from .dish_options import Dish, weights
from .lines import split_amount
from .offers import away_key, blockers, offer_status, takeaway_targets
from .rows import _page, with_tree
from .till import sale_row

#: How a menu's money is shared: each part's tax category and its weight.
Mix = list[tuple[str | None, int]]


# Not an assistant tool and no route: the public pages of other apps read it.
@operation(
    "combo.combo.for_customer",
    kind="query",
    permission="combo.view",
    input=ForCustomerIn,
    output=CustomerComboPage,
    ai=INTERNAL,
)
def list_for_customer(ctx: OperationContext, params: ForCustomerIn) -> dict:
    combos = with_tree(Combo.objects.filter(is_active=True).order_by("sort_order", "name", "id"))
    targets = takeaway_targets()
    sellable = [combo for combo in combos if not blockers(combo, targets)]
    urls, total = images.Urls(ctx.scope), consumer_total(ctx)
    shown = sellable[params.offset : params.offset + params.limit]
    rows = [as_paid(combo, targets, urls, total) for combo in shown]
    return _page(rows, len(sellable), params)


def as_paid(combo: Combo, targets: frozenset[str], urls: images.Urls, total: Totaller) -> dict:
    """``combo`` (with its prefetched tree) as the till offers it, its price and supplements at what the customer pays."""
    row = sale_row(combo, targets, urls)
    own = row["tax_category_key"]
    options = [option for group in combo.groups.all() for option in group.options.all()]
    keys = {option.id: own or away_key(option.product, targets) for option in options}
    mix: Mix = [(own, 1)] if own else _mix(_first_choices(combo, targets, keys))
    for group in row["groups"]:
        for option in group["options"]:
            option["price_delta"] = total(_shared(option["price_delta"], mix))
            option["tax_category_key"] = keys[option["id"]]
    return {**row, "price": total(_shared(combo.price, mix))}


def _first_choices(combo: Combo, targets: frozenset[str], keys: dict) -> list[Dish]:
    """The first choices on offer, as many as each course asks; of a menu that asks for none, its first one."""
    courses = [
        (group, [o for o in group.options.all() if offer_status(o, targets) == "offered"])
        for group in combo.groups.all()
    ]
    picked = []
    for group, options in courses:
        if group.allow_repeat:
            picked += [(option, group.min_choices) for option in options[:1] if group.min_choices]
        else:
            picked += [(option, 1) for option in options[: group.min_choices]]
    if not picked:
        picked = [(option, 1) for _group, options in courses for option in options][:1]
    return [Dish(keys[option.id], option.product.price, times, [], []) for option, times in picked]


def _mix(dishes: list[Dish]) -> Mix:
    """How the till shares the menu among ``dishes``: whole at their category when they have the same one, else by weight.
    Without a price to weigh them by it does not sell that pick, and no VAT is guessed."""
    keys = [dish.key for dish in dishes]
    if len(set(keys)) == 1:
        return [(keys[0], 1)]
    by = weights(dishes)
    return list(zip(keys, by, strict=True)) if any(by) else [(None, 1)]


def _shared(amount: int, mix: Mix) -> list[tuple[int, str | None]]:
    parts = split_amount(amount, [weight for _key, weight in mix])
    return [(part, key) for part, (key, _weight) in zip(parts, mix, strict=True)]
