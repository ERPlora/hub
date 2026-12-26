"""What a customer pays for each product, without VAT: the price Price lists resolves for them (their group's price
list, else the catalog's) for the boxes ordered, so a volume price applies from the quantity it starts at, with the VAT
Taxes says for the product's category taken out when that price carries it. Price lists compares only prices of one tax
basis, so when the business has a price list with the tax it is asked for both and the lower price without VAT wins, as
Business Central compares them. A product sold by weight (a unit of weight
and a price by weight, INVENTORY-F26) is priced per kilo, its boxes counted by their weight; any other, per box, which
is one of its unit, or per the boxes its price is set for (3,50 € a hundred screws), so the line multiplies that price
once and never one box's rounded to the cent. One whose tax category has no rule here yet cannot be priced: it is said
so, with the rule it misses, as Invoicing's catalog says it. The discount rule of Price lists that applies to those boxes («buy 2, get 1», 10 % from 5) is the
line's discount, as the part of the line it takes off. Both apps are asked by their operations, with the permissions of
whoever asks."""

from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import OperationError

from apps.sales_order.totals import KILO_IN, half_up
from base.operations import call, prices_carry_tax

HUNDREDTH = Decimal("0.01")
#: What Taxes answers when no rule applies to a category.
NO_RATE = "tax.no_rate"
NO_TAX_RULE = _(
    "“%(name)s” cannot be ordered yet: no tax rule applies to its tax category “%(category)s” here. "
    "Create its rule in Taxes › Rules."
)


@dataclass(frozen=True)
class Priced:
    product_id: UUID
    #: Without VAT, in cents: per ``per`` boxes, or per kilo of a product sold by weight.
    price: int
    #: The VAT, %, without the equivalence surcharge.
    tax_rate: Decimal
    tax_category_key: str
    #: The price list the price comes from; none, the catalog's.
    price_list: str | None
    #: The part of the line the discount rule of Price lists for its boxes takes off, %; 0 without one.
    discount: Decimal = Decimal(0)
    #: That rule's name; none without one.
    rule: str | None = None
    #: The boxes ``price`` is for: those its price is set for (a hundred screws); one box, or a kilo, for most.
    per: Decimal = Decimal(1)
    #: The equivalence surcharge its tax category adds on top of the VAT, %; 0 without one.
    surcharge_rate: Decimal = Decimal(0)


@dataclass(frozen=True)
class Unpriced:
    """A product on sale that cannot be priced here yet: no tax rule applies to its tax category."""

    product_id: UUID
    tax_category_key: str
    #: The rule it misses, in a sentence for the person ordering.
    reason: str


def no_rule(ctx: OperationContext, name: str, key: str) -> str:
    """Why the product ``name``, of the tax category ``key``, cannot be ordered: the rule it misses, named as Taxes names it."""
    try:
        category = call(ctx, "tax.category.get", {"key": key}).label
    except OperationError:
        category = key
    return str(NO_TAX_RULE) % {"name": name, "category": category}


def vat_and_surcharge(figures) -> tuple[Decimal, Decimal]:
    """The VAT of Taxes' ``figures`` and the equivalence surcharge its components add on top of it, %, as an invoice
    keeps them: 21 and 5,2, never a combined 26,2. The root rule is the first component."""
    vat = figures.components[0].rate_pct if figures.components else figures.tax_rate_pct
    return vat, figures.tax_rate_pct - vat


def rates_today(ctx: OperationContext, keys) -> dict[str, tuple[Decimal, Decimal] | None]:
    """The VAT and the equivalence surcharge Taxes applies today to each tax category of ``keys``, the ones an invoice
    issued now takes; none for one that has no rule here today."""
    rates: dict[str, tuple[Decimal, Decimal] | None] = {}
    for key in set(keys):
        try:
            rates[key] = vat_and_surcharge(call(ctx, "tax.rate.calculate", {"amount": 0, "tax_category_key": key}))
        except OperationError as refused:
            if refused.code != NO_RATE:
                raise
            rates[key] = None
    return rates


def weighed(product) -> bool:
    """Whether ``product`` (a row of Inventory) is sold by weight: measured and priced by a unit of weight."""
    return product.unit in KILO_IN and product.pricing_unit in KILO_IN


def priced_as_set(product) -> bool:
    """Whether ``product`` keeps its price as it is set, for the quantity of its own unit it is set for: one that is not
    sold by weight and is priced in its own unit."""
    return not weighed(product) and product.pricing_unit == product.unit


def rule_discount(answer) -> Decimal:
    """What the discount rule in Price lists' ``answer`` takes off its line, as a percent of it with two decimals: the one
    written in the rule or, when it is not a percent («buy 2, get 1»), the part of the line its cents are. The cents of a
    written percent come rounded, so working it out from them would give 5,01 % for a 5 %."""
    if answer.discount <= 0 or answer.line_amount <= 0:
        return Decimal(0)
    percent = answer.rule_percent
    if percent is None:
        percent = Decimal(100 * answer.discount) / answer.line_amount
    return percent.quantize(HUNDREDTH, rounding=ROUND_HALF_UP)


def priced_quantity(product) -> Decimal:
    """What the price of ``product`` is for, in its unit: a box, or a kilo of one sold by weight."""
    return KILO_IN[product.unit] if weighed(product) else Decimal(1)


def ordered_quantity(product, boxes: int) -> Decimal:
    """``boxes`` of ``product`` in its unit: the boxes, or their kilos by the weight of a box (a kilo without one)."""
    if not weighed(product):
        return Decimal(boxes)
    return boxes * (product.box_weight or Decimal(1)) * KILO_IN[product.unit]


class Pricer:
    """Prices products for one customer; whether the business's prices carry the tax is read once."""

    def __init__(self, ctx: OperationContext, customer_id: UUID) -> None:
        self.ctx = ctx
        self.customer_id = customer_id
        self._carries: bool | None = None
        self._with_tax: bool | None = None

    def priced(self, products) -> list[Priced]:
        """Each product of ``products`` with its price, in their order; one that cannot be priced or taxed is left out,
        as it could not be invoiced either."""
        return [found for product in products if isinstance(found := self.price(product), Priced)]

    def price(self, product, boxes: int | None = None) -> Priced | Unpriced | None:
        """The price of a box (or a kilo) of ``product`` when ``boxes`` of it are ordered; without them, the price of
        one, as the catalog shows it. Without a tax rule for its category, the rule it misses; none when it cannot be
        priced otherwise."""
        # Inventory's own flag: no tax category, or one Taxes deactivated, is not sold, as at the till.
        if product.needs_tax_setup or not product.tax_category_key:
            return None
        try:
            resolved, amount, line = self.resolved(product, boxes)
            figures = self.taxed(product, amount, resolved)
        except OperationError as refused:
            return self.unpriced(product) if refused.code == NO_RATE else None
        discount = rule_discount(line)
        vat, surcharge = vat_and_surcharge(figures)
        return Priced(
            product_id=product.id,
            price=figures.base,
            tax_rate=vat,
            surcharge_rate=surcharge,
            tax_category_key=product.tax_category_key,
            price_list=resolved.price_list_name,
            discount=discount,
            rule=line.rule_name if discount else None,
            per=product.price_quantity if priced_as_set(product) else Decimal(1),
        )

    def resolved(self, product, boxes: int | None):
        """Price lists' answer the price of ``boxes`` of ``product`` comes from, what the boxes its price is for (or a
        kilo) come to at that price and its answer for all those boxes, whose discount rule is the line's. A price kept
        as it is set is the one Price lists answers for those boxes; by weight, the amount Price lists gives for a kilo,
        unless the boxes reach another price (a volume price), whose amount for all of them is shared out among them."""
        one = priced_quantity(product)
        # Never less than what the price is for: a box of half a kilo is priced as a kilo, as its price list says.
        quantity = one if boxes is None else max(one, ordered_quantity(product, boxes))
        if priced_as_set(product):
            answer = self.resolve(product, quantity)
            return answer, answer.unit_price, answer
        single = self.resolve(product, one)
        if quantity == one:
            return single, single.line_amount, single
        reached = self.resolve(product, quantity)
        if (reached.unit_price, reached.price_list_id) == (single.unit_price, single.price_list_id):
            return single, single.line_amount, reached
        return reached, half_up(reached.line_amount * one / quantity), reached

    def unpriced(self, product) -> Unpriced:
        reason = no_rule(self.ctx, product.name, product.tax_category_key)
        return Unpriced(product_id=product.id, tax_category_key=product.tax_category_key, reason=reason)

    def resolve(self, product, quantity: Decimal):
        """Price lists' answer for ``quantity`` of ``product`` whose price is the lower without VAT: of the lists
        without the tax and, when the business has any, of those with it, each with those that follow the business; on a
        tie, the first. The catalog's price (no list) only prices a product that no list has, as in Price lists."""
        without = self.ask(product, quantity, False)
        if not self.lists_with_tax():
            return without
        carrying = self.ask(product, quantity, True)
        if carrying.price_list_id in (None, without.price_list_id):
            return without
        if without.price_list_id is None:
            return carrying
        return min((without, carrying), key=lambda answer: self.taxed(product, answer.unit_price, answer).base)

    def lists_with_tax(self) -> bool:
        """Whether the business has an active price list whose prices carry the tax; read once."""
        if self._with_tax is None:
            self._with_tax = call(self.ctx, "pricing.price_list.list", {"tax_basis": "included", "limit": 1}).total > 0
        return self._with_tax

    def ask(self, product, quantity: Decimal, tax_included: bool):
        return call(
            self.ctx,
            "pricing.price.resolve",
            {
                "product_id": str(product.id),
                "customer_id": str(self.customer_id),
                "quantity": str(quantity),
                "tax_included": tax_included,
            },
        )

    def taxed(self, product, amount: int, answer):
        """Taxes' figures of ``amount`` of ``product``, taken as carrying the tax when the price list of ``answer`` says
        so or, following the business, when the business sells with it."""
        carries = answer.tax_included if answer.tax_included is not None else self.business_carries()
        return call(
            self.ctx,
            "tax.rate.calculate",
            {"amount": amount, "tax_category_key": product.tax_category_key, "tax_included": carries},
        )

    def business_carries(self) -> bool:
        if self._carries is None:
            self._carries = prices_carry_tax(self.ctx)
        return self._carries
