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


def _as_it_is(amount: int, category_key: str | None) -> int:
    return amount


def consumer_prices(ctx: OperationContext) -> Pricer:
    """The pricer of the business ``ctx`` is in; whether its prices carry the tax is read once, and each amount of a
    category is calculated once. A price without a category, or whose category has no rule yet, is shown as it is: the
    till does not charge it either until Taxes has its rule, and no tax is guessed."""
    if prices_carry_tax(ctx):
        return _as_it_is
    reader = dataclasses.replace(ctx, permissions=ctx.permissions | {get_operation(CALCULATE).permission})

    @cache
    def with_tax(amount: int, category_key: str | None) -> int:
        if not amount or not category_key:
            return amount
        asked = {"amount": amount, "tax_category_key": category_key, "tax_included": False}
        try:
            return call(reader, CALCULATE, asked).total
        except Conflict as refused:
            if refused.code != "tax.no_rate":
                raise
            return amount

    return with_tax
