"""What an order adds up to, the way Invoicing closes the invoice it becomes: each line is its quantity by its price
after the discount, rounded to the cent once, and the VAT is closed once per rate on that rate's base, with the
equivalence surcharge of a rate closed apart on the same base (21 % and 5,2 %, never a combined 26,2 %). A price for more
than one box (a hundred screws) counts the share of it the line takes, to the thousandth as the invoice counts it. A line
sold by weight counts its real kilos, or its boxes by their approximate weight until it is weighed; then the order is an
estimate."""

from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal

HUNDRED = Decimal(100)
THOUSANDTH = Decimal("0.001")
#: The unit a line sold by weight is counted, priced and invoiced in.
KILO = "kg"
#: How many of each unit of weight a kilo is.
KILO_IN = {"kg": Decimal(1), "g": Decimal(1000), "t": Decimal("0.001")}


@dataclass(frozen=True)
class Line:
    boxes: int
    #: Without VAT, per ``price_quantity`` boxes, or per kilo of a line sold by weight, before the discount.
    unit_price: int
    #: The VAT, %, without the equivalence surcharge.
    tax_rate: Decimal
    discount: Decimal = Decimal(0)
    weighed: bool = False
    #: The kilos a box weighs, more or less; none counts a box as a kilo.
    box_weight: Decimal | None = None
    kilos: Decimal | None = None
    #: The boxes the price is for: a hundred of a price for a hundred screws; one box, or a kilo, for most.
    price_quantity: Decimal = Decimal(1)
    #: The equivalence surcharge its tax category adds on top of the VAT, %; 0 without one.
    surcharge_rate: Decimal = Decimal(0)


@dataclass(frozen=True)
class Rate:
    rate: Decimal
    base: int
    tax: int
    estimated: bool
    surcharge_rate: Decimal = Decimal(0)
    surcharge: int = 0


@dataclass(frozen=True)
class Totals:
    rates: list[Rate]
    base: int
    tax: int
    total: int
    estimated: bool
    #: Lines sold by weight still without their real kilos.
    to_weigh: int


def half_up(value: Decimal) -> int:
    return int(value.quantize(Decimal(1), rounding=ROUND_HALF_UP))


def net_price(unit_price: int, discount: Decimal) -> int:
    return half_up(Decimal(unit_price) * (HUNDRED - discount) / HUNDRED)


def unweighed(line: Line) -> bool:
    return line.weighed and line.kilos is None


def line_quantity(line: Line) -> Decimal:
    """Boxes; the kilos of a line sold by weight, the real ones or its boxes by the weight of a box."""
    if not line.weighed:
        return Decimal(line.boxes)
    if line.kilos is not None:
        return line.kilos
    return line.boxes * (line.box_weight or Decimal(1))


def invoiced_quantity(line: Line) -> Decimal:
    """What a line counts at its price, to the thousandth as its invoice counts it: its boxes or its kilos, over the boxes
    the price is for (250 screws at a price for a hundred, 2,5)."""
    return (line_quantity(line) / line.price_quantity).quantize(THOUSANDTH, rounding=ROUND_HALF_UP)


def line_amount(line: Line) -> int:
    return half_up(invoiced_quantity(line) * net_price(line.unit_price, line.discount))


def delivered_quantity(line: Line, unit: str) -> Decimal:
    """What a line delivers in the unit of its product: its boxes, or its kilos in its unit of weight."""
    if not line.weighed:
        return Decimal(line.boxes)
    return (line_quantity(line) * KILO_IN[unit]).quantize(THOUSANDTH)


def _rate(rate: Decimal, surcharge: Decimal, own: list[Line]) -> Rate:
    base = sum(line_amount(line) for line in own)
    return Rate(
        rate=rate,
        base=base,
        tax=half_up(base * rate / HUNDRED),
        estimated=any(unweighed(line) for line in own),
        surcharge_rate=surcharge,
        surcharge=half_up(base * surcharge / HUNDRED),
    )


def totals(lines: list[Line]) -> Totals:
    by_key: dict[tuple[Decimal, Decimal], list[Line]] = {}
    for line in lines:
        by_key.setdefault((line.tax_rate, line.surcharge_rate), []).append(line)
    rates = [_rate(rate, surcharge, by_key[rate, surcharge]) for rate, surcharge in sorted(by_key, reverse=True)]
    base = sum(rate.base for rate in rates)
    tax = sum(rate.tax + rate.surcharge for rate in rates)
    to_weigh = sum(1 for line in lines if unweighed(line))
    return Totals(rates=rates, base=base, tax=tax, total=base + tax, estimated=to_weigh > 0, to_weigh=to_weigh)
