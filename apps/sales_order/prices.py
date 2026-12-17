"""What a customer pays for each product, without VAT: the price Price lists resolves for them (their group's price
list, else the catalog's), with the VAT Taxes says for the product's category taken out when that price carries it.
A product sold by weight (a unit of weight and a price by weight, INVENTORY-F26) is priced per kilo; any other, per box,
which is one of its unit. Both apps are asked by their operations, with the permissions of whoever asks."""

from dataclasses import dataclass
from decimal import Decimal
from uuid import UUID

from live.context import OperationContext
from live.errors import OperationError

from apps.sales_order.totals import KILO_IN
from base.operations import call, prices_carry_tax


@dataclass(frozen=True)
class Priced:
    product_id: UUID
    #: Without VAT, in cents: per box, or per kilo of a product sold by weight.
    price: int
    tax_rate: Decimal
    tax_category_key: str
    #: The price list the price comes from; none, the catalog's.
    price_list: str | None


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
        """Each product of ``products`` with its price, in their order; one that cannot be priced or taxed is left out,
        as it could not be invoiced either."""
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
            figures = call(
                self.ctx,
                "tax.rate.calculate",
                {"amount": resolved.line_amount, "tax_category_key": product.tax_category_key, "tax_included": carries},
            )
        except OperationError:
            return None
        return Priced(
            product_id=product.id,
            price=figures.base,
            tax_rate=figures.tax_rate_pct,
            tax_category_key=product.tax_category_key,
            price_list=resolved.price_list_name,
        )

    def business_carries(self) -> bool:
        if self._carries is None:
            self._carries = prices_carry_tax(self.ctx)
        return self._carries
