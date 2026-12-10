"""How much of a dish the page orders: whole portions of what is sold by the unit, and of what is sold by a measure (a
kilo, a litre, an hour) its quantity in that unit, typed as the till types it."""

from decimal import Decimal
from typing import Annotated

from ninja import Field, Schema

#: The most of a measure one line orders, in its unit: a portion has a lower ceiling (``measures.MAX_PORTIONS``).
MAX_MEASURE = Decimal(9999)

#: What a line of the order asks for: whole portions, or a measure with up to three decimals (0.532 kg).
LineQuantity = Annotated[Decimal, Field(gt=0, le=MAX_MEASURE, decimal_places=3)]


class MeasureOut(Schema):
    """What a dish's price is for and how its quantity is typed («32,00 € / kg», 0,532 kg)."""

    unit: str = Field(
        description="What its quantity counts: «ud», whole portions; kg, l, h…, a measure typed with decimals."
    )
    step: Decimal = Field(description="The smallest change of its quantity: 1 a portion, 0.001 a kilo, 0.25 an hour.")
    price_quantity: Decimal = Field(description="How much of pricing_unit its price is for.")
    pricing_unit: str = Field(description="The unit its price is for.")
    price_ratio: tuple[int, int] = Field(
        description="How many of its price's quantity one of its unit is, as [numerator, denominator]: a quantity "
        "comes to price × quantity × ratio, rounded once to the cent."
    )


class LineUnitOut(Schema):
    quantity: Decimal = Field(description="How many of it, in its unit.")
    unit: str = Field(description="What the quantity counts: «ud», portions; kg, l, h…, a measure.")
