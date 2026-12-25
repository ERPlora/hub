"""A service's price on the public booking page, with how it is priced so «From €65.00» never reads as a fixed €65.00,
and as the customer pays it (``base.consumer_prices``): with its VAT when the business's prices do not carry it.

A business that hides its prices hides both: not even «Free» is shown.
"""

from ninja import Field, Schema

from apps.service.models.catalog import Service
from apps.service.schemas.catalog import PricingType
from base.consumer_prices import Pricer


class ServicePriceOut(Schema):
    price: int | None = Field(
        description="In cents; empty when the business does not show prices.", json_schema_extra={"money": True}
    )
    pricing_type: PricingType | None = Field(
        description="How it is priced: fixed, hourly, from (a minimum), variable or free; empty when the business "
        "does not show prices.",
        json_schema_extra={"choices_of": "service.pricing_type"},
    )


def shown_price(service: Service, show_prices: bool, priced: Pricer) -> dict:
    if not show_prices:
        return {"price": None, "pricing_type": None}
    category = service.tax_category.key if service.tax_category_id else None
    return {"price": priced(service.price, category), "pricing_type": service.pricing_type}
