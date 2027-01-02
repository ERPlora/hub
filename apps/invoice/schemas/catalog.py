"""Schemas of the catalog a quote or a manual invoice takes its items from: Inventory's products and Services' services."""

from decimal import Decimal
from typing import Literal
from uuid import UUID

from ninja import Field, Schema

from apps.tax.schemas.references import ITS_TAX_CATEGORY

Source = Literal["product", "service"]
#: Its values are named by the app's closed list of where a catalog item comes from.
SOURCE_NAMES = {"choices_of": "catalog_source"}

#: As many as a search box shows at once.
MAX_ITEMS = 50


class CatalogItemListIn(Schema):
    search: str | None = Field(
        None, max_length=200, description="Part of the name or the SKU, without minding case or accents.",
        examples=["shampoo"]
    )
    limit: int = Field(
        20, ge=1, le=MAX_ITEMS, description=f"How many items to return (1 to {MAX_ITEMS}).", examples=[20]
    )


class CatalogItemOut(Schema):
    source: Source = Field(description="product (Inventory) or service (Services).", json_schema_extra=SOURCE_NAMES)
    id: UUID = Field(description="The product's or the service's id.")
    description: str = Field(
        description="Its name, and the quantity its price is for when that is not one unit (e.g. «Saffron (100 g)»)."
    )
    sku: str = Field(description="Its code; empty when it has none.")
    unit_price: int | None = Field(
        description="Its price without tax, in cents, as an item's unit_price: a price that includes the tax "
        "(Sales' «Prices include VAT»; without Sales, it does) has it taken out. Empty while no tax rule applies to it.",
        json_schema_extra={"money": True},
    )
    tax_rate: Decimal | None = Field(description="The rate of its tax category today, %; empty while no tax rule applies.")
    tax_category_key: str = Field(
        description="Its tax category, which says how it is taxed (exempt, for one).", json_schema_extra=ITS_TAX_CATEGORY
    )
    no_tax_rule: str = Field(
        description="Why it cannot be taken into a line yet: no tax rule applies to its tax category. Empty when it can."
    )


class CatalogAppNotOn(Schema):
    """Inventory or Services while it is not on, for whoever could read its catalog."""

    name: str = Field(description="Its name, as the Apps screen says it.")
    summary: str = Field(description="What it is for, as the Apps screen says it.")
    may_turn_on: bool = Field(description="It is off and this person may turn it on.")


class CatalogItemsOut(Schema):
    sources: list[Source] = Field(
        description="The catalogs this person can take items from: the apps on that they may read.",
        json_schema_extra=SOURCE_NAMES,
    )
    rows: list[CatalogItemOut] = Field(description="The items found, by name.")
    apps_not_on: list[CatalogAppNotOn] = Field(
        description="Inventory or Services when it is not on in this business: its catalog was not searched."
    )
