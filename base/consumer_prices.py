"""What a customer pays for a price of the business's catalog, as a public page shows it (a menu, a booking page): the
price itself while the business's prices carry the tax, else the price with its category's tax on top, as the till
charges one of it. The tax is Taxes' own calculation, read as the platform: a visitor holds no right in Taxes."""

import dataclasses
from collections.abc import Callable
from functools import cache

from live.context import OperationContext
from live.errors import Conflict
from live.operations import get as get_operation

from base.operations import call, prices_carry_tax

CALCULATE = "tax.rate.calculate"

#: ``priced(amount, category_key)``: what a customer pays for ``amount`` cents of that tax category.
Pricer = Callable[[int, str | None], int]
#: ``total(parts)``: what a customer pays for one price split in parts, each its cents and its tax category.
Totaller = Callable[[list[tuple[int, str | None]]], int]


def _as_it_is(amount: int, category_key: str | None) -> int:
    return amount


def _calculator(ctx: OperationContext) -> Callable:
    """The tax of an amount of a category on top of it, each calculated once; none for an amount without a category, or
    whose category has no rule yet: the till does not charge it either until Taxes has its rule, and no tax is guessed."""
    reader = dataclasses.replace(ctx, permissions=ctx.permissions | {get_operation(CALCULATE).permission})

    @cache
    def calculate(amount: int, category_key: str | None):
        if not amount or not category_key:
            return None
        asked = {"amount": amount, "tax_category_key": category_key, "tax_included": False}
        try:
            return call(reader, CALCULATE, asked)
        except Conflict as refused:
            if refused.code != "tax.no_rate":
                raise
            return None

    return calculate


def consumer_prices(ctx: OperationContext) -> Pricer:
    """The pricer of the business ``ctx`` is in; whether its prices carry the tax is read once. A price whose tax cannot
    be calculated is shown as it is."""
    if prices_carry_tax(ctx):
        return _as_it_is
    calculate = _calculator(ctx)

    def with_tax(amount: int, category_key: str | None) -> int:
        taxed = calculate(amount, category_key)
        return amount if taxed is None else taxed.total

    return with_tax


def _declared_as(taxed) -> tuple:
    """What the tax agency is told of an amount: the till closes the tax once over all that is declared alike."""
    rates = tuple(component.rate_pct for component in taxed.components)
    return taxed.tax_kind, taxed.tax_regime_key, taxed.tax_operation_class, taxed.tax_exempt_reason, rates


def consumer_total(ctx: OperationContext) -> Totaller:
    """What the parts of one price come to for the customer in the business ``ctx`` is in: their sum while its prices
    carry the tax, else with the tax closed once over the parts declared alike, as the till closes a sale."""
    if prices_carry_tax(ctx):
        return lambda parts: sum(amount for amount, _key in parts)
    calculate = _calculator(ctx)

    def total(parts: list[tuple[int, str | None]]) -> int:
        of_category: dict[str | None, int] = {}
        for amount, key in parts:
            of_category[key] = of_category.get(key, 0) + amount
        untaxed, alike = 0, {}
        for key, amount in of_category.items():
            taxed = calculate(amount, key)
            if taxed is None:
                untaxed += amount
                continue
            declared = _declared_as(taxed)
            first, before = alike.get(declared, (key, 0))
            alike[declared] = (first, before + amount)
        return untaxed + sum(calculate(amount, key).total if amount else 0 for key, amount in alike.values())

    return total
