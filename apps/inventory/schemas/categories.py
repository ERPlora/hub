"""Schemas of the categories: their list and filters, create, edit and recover, and how a category reads."""

from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import ConfigDict, StringConstraints

from apps.inventory.schemas.fields import (
    EXAMPLE_CATEGORY_ID,
    MAX_BATCH,
    MAX_CATEGORIES,
    ORDER,
    TAX_RATE,
    CategoryRefIn,
    Description,
    Page,
    PageIn,
    TaxKey,
    _text,
)
from apps.tax.schemas.references import A_TAX_CATEGORY, ITS_TAX_CATEGORY
from base.attempt_key import AttemptIn
from base.schemas.shapes import Colour, says_shape

CategorySort = Literal[
    "name",
    "-name",
    "slug",
    "-slug",
    "icon",
    "-icon",
    "color",
    "-color",
    "product_count",
    "-product_count",
    "order",
    "-order",
]

CategoryName = _text(100, 1)
Slug = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, max_length=120, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$|^$"
    ),
    says_shape(
        _(
            "Use only lowercase letters without accents and digits, with a single hyphen (-) between words (for example "
            "wines-and-beers)."
        )
    ),
]
Icon = _text(64)


class CategoryFiltersIn(Schema):
    search: str | None = Field(None, max_length=100, description="Part of the name or the slug.", examples=["bebida"])
    name: str | None = Field(None, max_length=100, description="Part of the name.", examples=["Postres"])
    slug: str | None = Field(None, max_length=120, description="Part of the slug.", examples=["postres"])
    icon: str | None = Field(None, max_length=64, description="This exact icon.", examples=["ion:wine-outline"])
    color: str | None = Field(None, max_length=7, description="This exact colour (#rrggbb).", examples=["#eb445a"])
    product_count_min: int | None = Field(
        None, ge=0, description="At least this many active products, sold out included.", examples=[1]
    )
    product_count_max: int | None = Field(
        None, ge=0, description="At most this many active products, sold out included.", examples=[20]
    )
    sort: CategorySort = Field("name", description="Order; a leading '-' reverses it.", examples=["order"])


class CategoryListIn(PageIn, CategoryFiltersIn):
    ids: list[UUID] | None = Field(
        None,
        max_length=MAX_BATCH,
        description="Only these categories, by id (to name the categories of a product).",
        examples=[[EXAMPLE_CATEGORY_ID]],
    )


class CategoryIn(Schema):
    name: CategoryName = Field(
        description="The category's name. Before creating one, look at the ones there are (inventory.category.list): "
        "they may be written in another language («Desserts» for «postres»); if one is the same, ask.",
        examples=["Vinos"],
    )
    slug: Slug = Field("", description="Lowercase with dashes; empty = made from the name.", examples=["vinos"])
    description: Description = Field(
        "", description="Free description.", examples=["Red, white and rosé by the glass."]
    )
    icon: Icon = Field(
        "ion:cube-outline",
        description="Iconify icon (e.g. ion:wine-outline) for the till's strip.",
        examples=["ion:wine-outline"],
    )
    color: Colour = Field("#3880ff", description="Colour #rrggbb for the till's strip.", examples=["#7a1f3d"])
    order: int | None = Field(
        None,
        ge=0,
        le=1_000_000,
        description="Position on the till's strip: lower first, ties by name; empty = after the last one.",
        examples=[3],
    )
    tax_category_key: TaxKey | None = Field(
        None,
        title=TAX_RATE,
        description="Key of a tax category (Taxes app), optional.",
        json_schema_extra=A_TAX_CATEGORY,
        examples=["restaurant.alcohol"],
    )


class CategoryCreateIn(AttemptIn, CategoryIn):
    pass


class CategoryRecoverIn(CategoryIn):
    product_ids: list[UUID] = Field(
        default_factory=list,
        max_length=10_000,
        description="Deleted products to put back in it, so that they come back inside it when restored.",
    )


class CategoryPatchIn(CategoryRefIn):
    """Only the fields sent are changed; ``tax_category_key: ""`` clears it. A category is not deactivated."""

    model_config = ConfigDict(extra="forbid")

    name: CategoryName | None = Field(None, description="New name.", examples=["Vinos y cavas"])
    slug: Slug | None = Field(
        None, description="New slug; an empty text makes it again from the name.", examples=["vinos-y-cavas"]
    )
    description: Description | None = Field(None, description="New description.")
    icon: Icon | None = Field(None, description="New icon.", examples=["ion:beer-outline"])
    color: Colour | None = Field(None, description="New colour (#rrggbb).", examples=["#2dd36f"])
    order: int | None = Field(None, ge=0, le=1_000_000, description="New position on the till's strip.", examples=[1])
    tax_category_key: _text(64) | None = Field(
        None, title=TAX_RATE, description="Key of the new tax category; an empty text removes it.", json_schema_extra=A_TAX_CATEGORY
    )


class CategoryReorderIn(Schema):
    categories: list[CategoryRefIn] = Field(
        min_length=1,
        max_length=MAX_CATEGORIES,
        title=ORDER,
        description="Every category of the business, by id or name, in the new order.",
        examples=[
            [{"category": "Desayunos"}, {"category": "Bocadillos"}, {"category": "Postres"}, {"category": "Bebidas"}]
        ],
    )


class CategoryOut(Schema):
    id: UUID = Field(description="The category's id.", examples=[EXAMPLE_CATEGORY_ID])
    name: str = Field(description="Name.")
    slug: str = Field(description="Slug.")
    description: str = Field(description="Description.")
    icon: str = Field(description="Icon.")
    color: str = Field(description="Colour (#rrggbb).")
    order: int = Field(description="Position on the till's strip: lower first, ties by name.")
    tax_category_id: UUID | None = Field(description="The id of its tax category, if any.")
    tax_category_key: str | None = Field(description="Key of its tax category, if any.", json_schema_extra=ITS_TAX_CATEGORY)
    product_count: int = Field(description="Active products in it, sold out included (what the till shows).")


CategoryPage = Page[CategoryOut]


class CategoryReorderOut(Schema):
    categories: list[CategoryOut] = Field(description="Every category, in the order saved.")
