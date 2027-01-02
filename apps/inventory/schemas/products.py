"""Schemas of the products: their lists and filters, create, edit, sold out and restore, and how a product reads."""

from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict

from apps.inventory.schemas.fields import (
    A_CATEGORY,
    CATEGORIES,
    EXAMPLE_CATEGORY_ID,
    MAX_BATCH,
    TAX_CATEGORY,
    T_PRODUCT,
    Cents,
    Description,
    IN_THEIR_WORDS,
    EXAMPLE_PRODUCT_ID,
    Page,
    PageIn,
    ProductRefIn,
    ProductSearch,
    Quantity,
    TaxKey,
    UnitCode,
    _text,
)
from apps.tax.schemas.references import A_TAX_CATEGORY, ITS_TAX_CATEGORY
from base.schemas.custom_fields import (
    CustomFieldFiltersIn,
    CustomFieldsOnRow,
    CustomFieldValueOut,
    FormFieldValues,
)
from base.attempt_key import AttemptIn
from base.allergens import AllergensIn, AllergensOut, AllergensPatchIn
from base.recovery import ImageInCopyIn
from base.schemas.assistant import per_unit
from base.sensitive import COSTS

ProductType = Literal["physical", "service"]
ProductStatus = Literal["active", "inactive", "needs_tax_setup", "sold_out"]
ProductSort = Literal[
    "name",
    "-name",
    "sku",
    "-sku",
    "price",
    "-price",
    "stock",
    "-stock",
    "created_at",
    "-created_at",
]

#: What a product costs the business, as a product reads: only whoever sees the costs gets it (base.sensitive).
ProductCost = Annotated[
    int | None,
    Field(
        description="Cost in cents of the business's currency; null for whoever does not see the costs.",
        json_schema_extra={"money": True, **COSTS},
    ),
]
#: One of a product's categories, which the assistant's card and a report name by the category's name.
CategoryId = Annotated[UUID, Field(json_schema_extra=A_CATEGORY)]
SHOW_ON_WEBSITE = gettext_noop("Show on website")
SHOWN_ON_WEBSITE = "Whether the website's catalog shows it; off, the till still sells it."
#: A price is for its quantity of its pricing unit, else of the product's unit; a cost, for the product's unit.
PRICE_PER_UNIT = per_unit("pricing_unit", "unit", quantity="price_quantity", each="ud")
COST_PER_UNIT = {**COSTS, **per_unit("unit", each="ud")}
#: A change that sends a price or a cost alone keeps the units the product has: its card reads them.
NEW_PRICE_PER_UNIT = per_unit("pricing_unit", "unit", quantity="price_quantity", each="ud", read="inventory.product.get")
NEW_COST_PER_UNIT = {**COSTS, **per_unit("unit", each="ud", read="inventory.product.get")}
BOX_WEIGHT = "Of a product sold by the kilo, the kilos a box of it weighs, more or less; null when it says none."
WITH_OR_WITHOUT_TAX = "tax included unless Sales' «Prices include VAT» is off (included without Sales)"
PRICE_IN = f"in cents of the business's currency, {WITH_OR_WITHOUT_TAX}, per price_quantity of pricing_unit."
Name = _text(200, 1)
Sku = _text(64)
Ean13 = _text(13)


class ProductSoldOutIn(ProductRefIn):
    sold_out: bool = Field(
        title=gettext_noop("Sold out"),
        description="True: sold out («86»), the till stops offering it; false: back on sale.",
        examples=[True],
    )


class ProductIdIn(Schema):
    """A product by its id alone: the one a deleted product keeps (INVENTORY-F34), the same in a separate copy of the
    business and in the business."""

    id: UUID = Field(title=T_PRODUCT, description="The product's id.")


class ProductRestoreIn(ProductIdIn, ImageInCopyIn):
    """A deleted product of a separate copy the business still holds, by its id, and the image it showed there: one
    deleted before deleting kept the image of the library gets it back."""


class ProductFiltersIn(CustomFieldFiltersIn):
    """The product list's search, filters and order; the export takes the same."""

    search: str | None = Field(
        None,
        max_length=200,
        description=f"Part of the name or the SKU, or of what a text custom field says, {IN_THEIR_WORDS}.",
        examples=["café"],
    )
    name: str | None = Field(
        None, max_length=200, description=f"Part of the name, {IN_THEIR_WORDS}.", examples=["croissant"]
    )
    sku: str | None = Field(None, max_length=64, description="Part of the SKU.", examples=["1004"])
    price_min: Cents | None = Field(
        None, description="Lowest price, in cents of the business's currency, as the product keeps it.", examples=[150]
    )
    price_max: Cents | None = Field(
        None, description="Highest price, in cents of the business's currency, as the product keeps it.", examples=[450]
    )
    stock_min: Quantity | None = Field(None, description="Lowest stock, in each product's unit.", examples=[0])
    stock_max: Quantity | None = Field(None, description="Highest stock, in each product's unit.", examples=[10])
    status: ProductStatus | None = Field(
        None,
        description="active or inactive (with a tax category), needs_tax_setup (no tax category: cannot be sold), "
        "or sold_out (marked sold out: the till does not offer it).",
        json_schema_extra={"choices_of": "product_status"},
        examples=["needs_tax_setup"],
    )
    is_active: bool | None = Field(
        None,
        description="Only the products on sale in the till (true: active and not sold out) or the rest "
        "(false: inactive or sold out); with include_sold_out, the active switch alone.",
        examples=[True],
    )
    include_sold_out: bool = Field(
        False,
        description="With is_active: filter by the active switch alone, sold out or not (screens that "
        "configure rather than sell, such as a menu's choices).",
    )
    needs_tax_setup: bool | None = Field(
        None, description="Only products without (true) or with (false) a tax category."
    )
    tracks_stock: bool | None = Field(
        None,
        description="Only products whose stock is (true) or is not (false) tracked.",
    )
    category_id: UUID | None = Field(
        None, description="Only the products of this category, by its id.", examples=[EXAMPLE_CATEGORY_ID]
    )
    category: str | None = Field(
        None,
        max_length=200,
        description="Only the products of the category with this name or slug.",
        examples=["Bebidas"],
    )
    product_type: ProductType | None = Field(
        None, description="physical (has stock) or service (never has stock).", examples=["physical"]
    )
    sort: ProductSort = Field("name", description="Order; a leading '-' reverses it.", examples=["-price"])


class ProductListIn(PageIn, ProductFiltersIn):
    pass


class ForSaleListIn(PageIn):
    search: ProductSearch = None
    show_on_website: bool | None = Field(
        None,
        description="Only the ones the business shows (true) or hides (false) on its website; the till asks none.",
        examples=[True],
    )


class ProductIn(AllergensIn):
    name: Name = Field(
        description="The product's name, as the till and the ticket show it.", examples=["Café con leche"]
    )
    sku: Sku = Field(
        "",
        description="The product's code; its identity, never edited afterwards. Left empty, it gets the next number "
        "of the catalog's own, from 10000.",
        examples=["10042"],
    )
    price: Cents = Field(
        description="Sale price " + PRICE_IN,
        json_schema_extra=PRICE_PER_UNIT,
        examples=[180],
    )
    tax_category_key: TaxKey = Field(
        title=TAX_CATEGORY,
        description="Key of the tax category (Taxes app) that says how it is taxed.",
        json_schema_extra=A_TAX_CATEGORY,
        examples=["restaurant.drink"],
    )
    cost: Cents = Field(
        0,
        description="Cost in cents of the business's currency, per unit; only whoever sees the costs sends one.",
        json_schema_extra=COST_PER_UNIT,
        examples=[45],
    )
    initial_stock: Quantity = Field(
        Decimal("0"),
        ge=0,
        title=gettext_noop("Initial stock"),
        description="Stock it starts with, in its unit; it leaves an 'initial' movement.",
        examples=[24],
    )
    low_stock_threshold: Quantity | None = Field(
        None,
        ge=0,
        description="Low-stock threshold, in its unit; null takes the business's default from the settings.",
        examples=[6],
    )
    ean13: Ean13 | None = Field(None, description="Its EAN-13 barcode, if it has one.", examples=["8412345678905"])
    description: Description = Field("", description="Free description.", examples=["Espresso with steamed milk."])
    product_type: ProductType = Field(
        "physical", description="physical (has stock) or service (never has stock).", examples=["physical"]
    )
    unit: UnitCode = Field("ud", description="Unit of measure of its stock and of its quantities.", examples=["ud"])
    price_quantity: Quantity = Field(
        Decimal("1"),
        gt=0,
        description="The price is per this quantity (e.g. 100 for 'per 100 g').",
        examples=[1],
    )
    pricing_unit: UnitCode | None = Field(
        None, description="The unit the price refers to; null = the product's unit.", examples=["ud"]
    )
    box_weight: Quantity | None = Field(None, gt=0, description=BOX_WEIGHT, examples=[5])
    track_stock: bool | None = Field(
        None,
        description="Whether its stock is tracked; null follows the business's setting.",
        examples=[True],
    )
    category_ids: list[CategoryId] = Field(
        default_factory=list,
        max_length=MAX_BATCH,
        title=CATEGORIES,
        description="Categories that group it in the till, by their ids.",
        examples=[[EXAMPLE_CATEGORY_ID]],
    )
    is_active: bool = Field(
        True,
        description="Whether it is on sale; one created inactive stays out of the till until it is activated.",
        examples=[True],
    )
    show_on_website: bool = Field(True, title=SHOW_ON_WEBSITE, description=SHOWN_ON_WEBSITE, examples=[True])


class ProductCreateIn(AttemptIn, ProductIn):
    field_values: FormFieldValues = None


class ProductRecoverIn(ProductIn, ImageInCopyIn):
    """A product of a separate copy the business no longer holds: what ``inventory.product.create`` takes and the image
    it showed there (the business makes its own id)."""


class ProductPatchIn(ProductRefIn, AllergensPatchIn):
    """Only the fields sent are changed; ``null`` removes ``box_weight`` and leaves any other as it is; ``ean13: ""`` clears it.

    The SKU (the product's identity), the type and the stock are not editable: sending them is a 422.
    """

    model_config = ConfigDict(extra="forbid")

    name: Name | None = Field(None, description="New name.", examples=["Café con leche grande"])
    price: Cents | None = Field(
        None,
        description="New price in cents of the business's currency, " + WITH_OR_WITHOUT_TAX + ".",
        json_schema_extra=NEW_PRICE_PER_UNIT,
        examples=[220],
    )
    cost: Cents | None = Field(
        None,
        description="New cost in cents of the business's currency; only whoever sees the costs sends one.",
        json_schema_extra=NEW_COST_PER_UNIT,
        examples=[50],
    )
    low_stock_threshold: Quantity | None = Field(None, ge=0, description="New low-stock threshold.", examples=[10])
    ean13: Ean13 | None = Field(
        None, description="New EAN-13; an empty text removes it."
    )
    description: Description | None = Field(None, description="New description.")
    tax_category_key: TaxKey | None = Field(
        None, title=TAX_CATEGORY, description="Key of the new tax category; it cannot be emptied.", json_schema_extra=A_TAX_CATEGORY
    )
    is_active: bool | None = Field(None, description="Activate (true) or deactivate (false) it.", examples=[False])
    unit: UnitCode | None = Field(
        None, description="New unit of measure; only while its stock is zero."
    )
    price_quantity: Quantity | None = Field(
        None, gt=0, description="New quantity the price refers to."
    )
    pricing_unit: UnitCode | None = Field(
        None, description="New unit the price refers to."
    )
    box_weight: Quantity | None = Field(None, gt=0, description=BOX_WEIGHT + " Sent as null, it is removed.")
    track_stock: bool | None = Field(
        None, description="Track (true) or stop tracking (false) its stock."
    )
    show_on_website: bool | None = Field(None, title=SHOW_ON_WEBSITE, description=SHOWN_ON_WEBSITE, examples=[False])
    category_ids: list[CategoryId] | None = Field(
        None,
        max_length=MAX_BATCH,
        title=CATEGORIES,
        description="Its categories, all of them, by their ids: replaces the ones it had.",
        examples=[[EXAMPLE_CATEGORY_ID]],
    )
    field_values: FormFieldValues = None


class ProductOut(AllergensOut):
    id: UUID = Field(description="The product's id.", examples=[EXAMPLE_PRODUCT_ID])
    name: str = Field(description="Name.")
    sku: str = Field(description="SKU, its identity.")
    ean13: str | None = Field(description="EAN-13 barcode.")
    description: str = Field(description="Description.")
    product_type: ProductType = Field(description="physical or service.")
    price: int = Field(description="Price " + PRICE_IN, json_schema_extra={"money": True})
    cost: ProductCost
    stock: Decimal = Field(description="Current stock, in its unit.")
    tracked_stock: Decimal | None = Field(
        description="Its stock as its list shows it: the current stock while stock control applies to it, none while it "
        "does not."
    )
    low_stock_threshold: Decimal = Field(description="Low-stock threshold.")
    unit: UnitCode = Field(description="Unit of measure.")
    price_quantity: Decimal = Field(description="Quantity the price refers to.")
    pricing_unit: UnitCode = Field(description="Unit the price refers to.")
    box_weight: Decimal | None = Field(description=BOX_WEIGHT)
    tax_category_id: UUID | None = Field(description="The id of its tax category.")
    tax_category_key: str | None = Field(description="Key of its tax category.", json_schema_extra=ITS_TAX_CATEGORY)
    needs_tax_setup: bool = Field(
        description="True: no tax category, it cannot be sold until it has one."
    )
    track_stock: bool | None = Field(
        description="Its own decision on stock control; null follows the business."
    )
    tracks_stock: bool = Field(description="Whether stock control applies to it now.")
    is_active: bool = Field(description="Active: sold in the till, unless it is sold out.")
    is_sold_out: bool = Field(
        description="Sold out («86»): still active, but the till does not offer it until it is back on sale."
    )
    status: ProductStatus = Field(
        description="The status its list filters by: needs_tax_setup or sold_out while it cannot be sold, else its switch.",
        json_schema_extra={"choices_of": "product_status"},
    )
    show_on_website: bool = Field(description=SHOWN_ON_WEBSITE)
    category_ids: list[CategoryId] = Field(description="The ids of its categories.")
    image: str = Field(
        description="Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, "
        "or empty."
    )
    image_url: str = Field(description="Where the Hub serves its image; empty: it has none (show its initials).")
    created_at: datetime = Field(description="When it was created (ISO 8601, with its offset).")
    updated_at: datetime = Field(description="When it last changed (ISO 8601, with its offset).")


class ProductDetailOut(ProductOut):
    """One product, with the business's own fields."""

    custom_fields: list[CustomFieldValueOut] = Field(description="The active custom fields with its values.")


class ProductListRow(CustomFieldsOnRow, ProductOut):
    """A product as the list shows it, with its custom fields for the download."""


ProductPage = Page[ProductListRow]


class ProductsOut(Schema):
    rows: list[ProductOut] = Field(description="The products, as they are now.")


class SaleProductOut(AllergensOut):
    """What the till needs to price and sell a product; never its stock."""

    id: UUID = Field(description="The product's id.")
    name: str = Field(description="Name, as the ticket and the kitchen read it.")
    description: str = Field(description="Description, as the website's catalog shows it under the name.")
    sku: str = Field(description="SKU.")
    product_type: ProductType = Field(description="physical or service.")
    price: int = Field(description="Price " + PRICE_IN, json_schema_extra={"money": True})
    cost: ProductCost
    tax_category_id: UUID | None = Field(description="The id of its tax category.")
    tax_category_key: str | None = Field(description="Key of its tax category.", json_schema_extra=ITS_TAX_CATEGORY)
    needs_tax_setup: bool = Field(
        description="True: it cannot be sold until it has a tax category."
    )
    unit: UnitCode = Field(description="Unit of measure.")
    price_quantity: Decimal = Field(description="Quantity the price refers to.")
    pricing_unit: UnitCode = Field(description="Unit the price refers to.")
    tracks_stock: bool = Field(description="Whether a sale lowers its stock.")
    show_on_website: bool = Field(description=SHOWN_ON_WEBSITE)
    image: str = Field(
        description="Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, "
        "or empty."
    )
    image_url: str = Field(description="Where the Hub serves its image; empty: it has none (show its initials).")


SaleProductPage = Page[SaleProductOut]
