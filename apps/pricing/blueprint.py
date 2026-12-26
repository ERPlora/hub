"""What of Price lists travels in an export of the business (BASE-F35): the active price lists, each with its prices,
and the active discount rules, read with the app's own lists and written with its own creates. A list and a rule are
named by their code; a product by its code (its name without one), a category and a customer group by their name, and
a service by its name and its category, never by an id of the business that made the file. What names a customer
group, a product, a category or a service the business that loads it does not have is refused with Price lists' own
reason, so a group's prices or discount never reach every customer. The general list keeps its mark only in a business
without one of its own. Deactivated lists and rules stay out, and stay when the app is reset."""

from collections import defaultdict
from decimal import Decimal
from typing import Any

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import OperationError

from base.blueprint.calls import (
    Dataset,
    Identity,
    Loaded,
    as_text,
    attempt,
    call,
    count_of,
    create_each,
    given,
    identity,
    ids_of,
    listed,
    pages,
    remover,
    text_of,
)
from base.blueprint.datasets import SERVICE_CATEGORY, known_services, service_categories, to_service

LIST_FIELDS = ("code", "name", "currency", "tax_included", "customer_group", "valid_from", "valid_until", "is_default")
PRICE_FIELDS = ("product", "service", "service_id", "min_quantity", "price")
RULE_OWN_FIELDS = (
    "code", "name", "rule_type", "percent", "amount", "buy_quantity", "get_quantity", "applies_to", "min_quantity",
    "valid_from", "valid_until", "priority",
)  # fmt: skip
RULE_FIELDS = (*RULE_OWN_FIELDS, "tiers", "category", "product", "service", "service_id", "customer_group")
EVERY = {"status": "all"}
GENERAL_KEPT = _("“%(row)s” arrives as one more price list: this business already has its own general one.")


def _named(row: dict) -> str:
    """How the report names a list or a rule of the file: by its name, as Price lists shows it."""
    return text_of(row, "name") or text_of(row, "code")


def _code(row: dict) -> Identity:
    return identity(text_of(row, "code"))


def _cell(value: Any) -> Any:
    """A value as the file keeps it: a quantity or a percent as its exact text, a day as ``2026-12-25``."""
    return str(value) if isinstance(value, Decimal) else as_text(value)


def _list_rows(ctx: OperationContext) -> list[dict]:
    prices = defaultdict(list)
    categories = service_categories(ctx)
    for item in pages(ctx, "pricing.price_item.list"):
        if item.kind == "product":
            article = {"product": item.sku or item.name}
        else:
            article = {"service": item.name, SERVICE_CATEGORY: categories.get(item.service_id, "")}
        prices[item.price_list_id].append(article | {"min_quantity": _cell(item.min_quantity), "price": item.price})
    return [
        {name: _cell(getattr(row, name)) for name in LIST_FIELDS if name != "customer_group"}
        | {"customer_group": row.customer_group_name or "", "prices": prices[row.id]}
        for row in pages(ctx, "pricing.price_list.list")
    ]


def _list_load(ctx: OperationContext, rows: list[dict], loaded: Loaded) -> None:
    """Each list the business does not have, by its code, made with its prices; the business's own general list keeps
    its mark."""
    lists = list(pages(ctx, "pricing.price_list.list", **EVERY))
    general_kept = any(row.is_default for row in lists)
    services = known_services(ctx)

    def build(row: dict) -> dict:
        return given(row, LIST_FIELDS) | {"is_default": row.get("is_default") is True and not general_kept}

    def fill(row: dict, pk: str) -> None:
        name = _named(row)
        if row.get("is_default") is True and general_kept:
            loaded.warn(str(GENERAL_KEPT) % {"row": name})
        for price in listed(row, "prices", dict):
            article = text_of(price, "product") or text_of(price, "service")
            attempt(ctx, loaded, f"{name} · {article}", "pricing.price_item.add", price_list_id=pk,
                    **given(to_service(price, services), PRICE_FIELDS))

    create_each(ctx, rows, loaded, name="pricing.price_list.create", key=_code,
                existing=[identity(row.code) for row in lists], build=build, label=_named, after=fill)


def _remove_list(ctx: OperationContext, pk: str) -> None:
    """Price lists never deletes its general list: the mark goes first."""
    if call(ctx, "pricing.price_list.get", id=pk).is_default:
        call(ctx, "pricing.price_list.set_default", id=pk, is_default=False)
    call(ctx, "pricing.price_list.delete", id=pk)


def _product_code(ctx: OperationContext, rule) -> str:
    """The product a rule applies to, by its code (its name without one); by the name the rule keeps, when Inventory no
    longer reads it."""
    if rule.product_id is None:
        return ""
    try:
        product = call(ctx, "inventory.product.get", id=rule.product_id)
    except OperationError:
        return rule.product_name or ""
    return product.sku or product.name


def _rule_rows(ctx: OperationContext) -> list[dict]:
    categories = service_categories(ctx)
    return [
        {name: _cell(getattr(rule, name)) for name in RULE_OWN_FIELDS}
        | {
            "tiers": [{"min_quantity": _cell(tier.min_quantity), "percent": _cell(tier.percent)} for tier in rule.tiers],
            "category": rule.category_name or "",
            "product": _product_code(ctx, rule),
            "service": rule.service_name or "",
            SERVICE_CATEGORY: categories.get(rule.service_id, ""),
            "customer_group": rule.customer_group_name or "",
        }
        for rule in pages(ctx, "pricing.rule.list")
        # A rule of a group Customers just deleted applies to nobody until Price lists switches it off: without its
        # group's name the file would hand it to every customer of the business that loads it.
        if rule.customer_group_id is None or rule.customer_group_name
    ]


def _rule_load(ctx: OperationContext, rows: list[dict], loaded: Loaded) -> None:
    """Each rule the business does not have, active or not, by its code."""
    existing = [identity(rule.code) for rule in pages(ctx, "pricing.rule.list", **EVERY)]
    services = known_services(ctx)
    create_each(ctx, rows, loaded, name="pricing.rule.create", key=_code, existing=existing,
                build=lambda row: given(to_service(row, services), RULE_FIELDS), label=_named)


DATASETS = [
    Dataset(
        key="pricing.price_list",
        models=("PriceList", "PriceItem"),
        label=_("Price lists"),
        rows=_list_rows,
        ids=ids_of("pricing.price_list.list"),
        count=count_of("pricing.price_list.list"),
        load=_list_load,
        remove=_remove_list,
    ),
    Dataset(
        key="pricing.rule",
        models=("DiscountRule",),
        label=_("Discount rules"),
        rows=_rule_rows,
        ids=ids_of("pricing.rule.list"),
        count=count_of("pricing.rule.list"),
        load=_rule_load,
        remove=remover("pricing.rule.delete"),
    ),
]
