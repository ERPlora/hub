"""How the table's page measures a dish, as the till sells it: whole portions of what is sold by the unit, and of what
is sold by a measure (a kilo, a litre, an hour) its quantity in that unit, on that unit's step (0,532 kg). A quantity
comes to what Sales charges for its line: the price times how many of the price's quantity it is, rounded once to the
cent. A set menu is a portion."""

from dataclasses import dataclass
from decimal import Decimal
from fractions import Fraction

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload

from apps.online_order.schemas import MAX_QUANTITY
from apps.sale.pricing import half_up, price_ratio
from apps.sale.queries.line_parts import check_grid
from base.operations import call

#: What a dish sold by the unit counts.
PORTION_UNIT = "ud"
TOO_MANY = _("At most %(max)s of each dish or set menu.")


@dataclass(frozen=True)
class Measure:
    """How a dish is ordered: the unit its quantity counts, that unit's step and how many of its price's quantity one
    of its unit is."""

    unit: str
    step: Decimal
    ratio: Fraction

    def row(self) -> dict:
        """What the menu says of it."""
        return {"unit": self.unit, "step": self.step, "price_ratio": (self.ratio.numerator, self.ratio.denominator)}


PORTION = Measure(PORTION_UNIT, Decimal(1), Fraction(1))


def units(ctx: OperationContext) -> dict[str, tuple[int, int, Decimal]]:
    """``{code: (factor_num, factor_den, step)}`` of Inventory's units of measure."""
    return {
        unit.code: (unit.factor_num, unit.factor_den, Decimal(unit.increment))
        for unit in call(ctx, "inventory.unit.list", {"limit": 100}).rows
    }


def measure_of(product, known: dict[str, tuple[int, int, Decimal]]) -> Measure:
    """A product on sale (a row of ``inventory.product.list_for_sale``) as the page measures it."""
    unit, priced_in = known[product.unit], known[product.pricing_unit]
    ratio = price_ratio(Decimal(1), unit[:2], priced_in[:2], product.price_quantity)
    return Measure(product.unit, unit[2], ratio)


def amount(index: int, quantity: Decimal, unit_price: int, measure: Measure) -> int:
    """What ``quantity`` of the line ``index`` comes to at ``unit_price``. Refused off its unit's step (part of a
    portion included), and over ``MAX_QUANTITY`` portions."""
    try:
        check_grid(quantity, measure.step, measure.unit)
    except Conflict as off:
        raise Conflict(off.message, code=off.code, fields={f"lines.{index}": off.message}) from None
    if measure.unit == PORTION_UNIT and quantity > MAX_QUANTITY:
        message = str(TOO_MANY) % {"max": MAX_QUANTITY}
        raise InvalidPayload(message, fields={f"lines.{index}": message})
    return half_up(unit_price * Fraction(quantity) * measure.ratio)
