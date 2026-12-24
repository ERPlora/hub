"""What a customer pays for each product, without VAT: the price Price lists resolves for them (their group's price
list, else the catalog's), with the VAT Taxes says for the product's category taken out when that price carries it.
A product sold by weight (a unit of weight and a price by weight, INVENTORY-F26) is priced per kilo; any other, per box,
which is one of its unit. Both apps are asked by their operations, with the permissions of whoever asks. One whose tax category has no rule yet has no price: how much
VAT to take out, or to add, is not known, and it says which rule is missing."""

from dataclasses import dataclass
from decimal import Decimal
from uuid import UUID

from live.context import OperationContext
from live.errors import Conflict, OperationError

from apps.invoice.queries.catalog import no_tax_rule
from apps.sales_order.totals import KILO_IN
from base.operations import call, prices_carry_tax


@dataclass(frozen=True)
class Priced:
    product_id: UUID
    #: Without VAT, in cents: per box, or per kilo of a product sold by weight; none without a tax rule.
    price: int | None
    tax_rate: Decimal | None
    tax_category_key: str
    #: The price list the price comes from; none, the catalog's.
    price_list: str | None
    #: Why it cannot be ordered yet: its tax category has no rule. Empty when it can.
    no_tax_rule: str = ""


def weighed(product) -> bool:
    """Whether ``product`` (a row of Inventory) is sold by weight: measured and priced by a unit of weight."""
    return product.unit in KILO_IN and product.pricing_unit in KILO_IN


class Pricer:
    """Prices products for one customer; whether the business's prices carry the tax is read once."""

    def __init__(self, ctx: OperationContext, customer_id: UUID) -> None:
        self.ctx = ctx
        self.customer_id = customer_id
        self._carries: bool | None = None

    def priced(self, products) -> list[Priced]:
        """Each product of ``products`` with its price, in their order; one that is not sold is left out."""
        return [found for product in products if (found := self.price(product)) is not None]

    def price(self, product) -> Priced | None:
        # Inventory's own flag: no tax category, or one Taxes deactivated, is not sold, as at the till.
        if product.needs_tax_setup or not product.tax_category_key:
            return None
        quantity = KILO_IN[product.unit] if weighed(product) else Decimal(1)
        try:
            resolved = call(
                self.ctx,
                "pricing.price.resolve",
                {
                    "product_id": str(product.id),
                    "customer_id": str(self.customer_id),
                    "quantity": str(quantity),
                    "tax_included": False,
                },
            )
            carries = resolved.tax_included if resolved.tax_included is not None else self.business_carries()
            figures = self._taxed(product.tax_category_key, resolved.line_amount, carries)
        except OperationError:
            return None
        return Priced(
            product_id=product.id,
            price=figures.base if figures else None,
            tax_rate=figures.tax_rate_pct if figures else None,
            tax_category_key=product.tax_category_key,
            price_list=resolved.price_list_name,
            no_tax_rule="" if figures else no_tax_rule(product.name, product.tax_category_key),
        )

    def _taxed(self, category_key: str, amount: int, carries: bool):
        """Taxes' split of ``amount``, or ``None`` when no rule applies to the category."""
        asked = {"amount": amount, "tax_category_key": category_key, "tax_included": carries}
        try:
            return call(self.ctx, "tax.rate.calculate", asked)
        except Conflict as refusal:
            if refusal.code != "tax.no_rate":
                raise
            return None

    def business_carries(self) -> bool:
        if self._carries is None:
            self._carries = prices_carry_tax(self.ctx)
        return self._carries
