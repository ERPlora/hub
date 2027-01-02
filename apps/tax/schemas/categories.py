"""The tax categories products and services link to."""

from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import StringConstraints

from apps.tax.models import CATEGORY_KEY_MAX_LENGTH, CATEGORY_KEY_RE
from apps.tax.schemas.fields import DIRECTION, SEARCH, Direction, OperationClass, Page, PageIn
from apps.tax.schemas.jurisdiction import COUNTRY, REGION, OptionalCountry, OptionalRegion, _RegionOfTheCountry
from apps.tax.schemas.references import A_TAX_CATEGORY, CATEGORY, CATEGORY_REF, ITS_TAX_CATEGORY, CategoryRef
from base.schemas.shapes import says_shape

NewCategoryKey = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=CATEGORY_KEY_MAX_LENGTH,
        pattern=CATEGORY_KEY_RE,
    ),
    says_shape(
        _(
            "Use only lowercase letters without accents, digits, dots (.) and underscores (_), starting with a letter (for "
            "example food.takeaway)."
        )
    ),
]
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)
]
Description = Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)]


class CategoryListIn(_RegionOfTheCountry, PageIn):
    """The categories (the active ones unless ``status`` says otherwise); each row says its rate in force today where
    ``country_code`` and ``region_code`` say."""

    search: str | None = Field(
        None,
        max_length=120,
        description=SEARCH + " Key, name or description, stored or translated.",
        examples=["alcohol"],
    )
    key: str | None = Field(
        None, max_length=CATEGORY_KEY_MAX_LENGTH, description="Part of the key.", examples=["restaurant"]
    )
    name: str | None = Field(
        None, max_length=255, description="Part of the stored name."
    )
    display_name: str | None = Field(
        None, max_length=255, description="Part of the name as the reader sees it."
    )
    display_description: str | None = Field(
        None,
        max_length=1000,
        description="Part of the description as the reader sees it.",
    )
    is_system: bool | None = Field(
        None, description="True: factory categories only; false: the business's own.", examples=[False]
    )
    status: Literal["active", "inactive", "all"] = Field(
        "active",
        description="active (the ones offered to choose), inactive (the deactivated ones) or all.",
        examples=["active"],
    )
    sort: Literal[
        "key",
        "name",
        "display_name",
        "display_description",
        "is_system",
        "is_active",
        "id",
    ] = Field("key", description="Column to sort by.")
    dir: Direction = Field("asc", description=DIRECTION)
    country_code: OptionalCountry = Field(
        None,
        description=COUNTRY + " Where the rate column is read; empty = the business's country and region.",
        examples=["ES"],
    )
    region_code: OptionalRegion = Field(None, description=REGION, examples=["ES-CN"])


class CategoryGetIn(Schema):
    key: CategoryRef = Field(description=CATEGORY_REF, examples=["restaurant.food"])


class CategoryIn(Schema):
    key: NewCategoryKey = Field(
        description="The key products and services link to; lowercase, starting with a letter; letters, digits, "
        "dots and underscores (product.books). It never changes.",
        examples=["food.takeaway"],
    )
    name: Name = Field(description="The name shown.", examples=["Takeaway food"])
    description: Description = Field(
        "", description="An optional description.", examples=["Prepared food sold to take away."]
    )
    is_system: bool = Field(
        False, description="Mark it as a factory category (shown as «System»).", examples=[False]
    )


class CategoryRefIn(Schema):
    tax_category_key: CategoryRef = Field(
        title=CATEGORY, description=CATEGORY_REF, json_schema_extra=A_TAX_CATEGORY, examples=["food.takeaway"]
    )


class CategoryRenameIn(CategoryRefIn):
    """A category of the business's own, corrected: its key never changes; what is left out stays as it is."""

    name: Name | None = Field(None, description="The new name; left out, it is kept.", examples=["Takeaway and delivery food"])
    description: Description | None = Field(
        None,
        description="The new description; left out, it is kept, and empty, it is cleared.",
        examples=["Prepared food sold to take away or delivered."],
    )


class CategoryOut(Schema):
    id: UUID = Field(description="The category's id.", examples=["0194f3a1-2b6d-7e40-8c15-3f9a7d2e6b41"])
    key: str = Field(
        description="The key products and services link to.", json_schema_extra=ITS_TAX_CATEGORY, examples=["restaurant.food"]
    )
    name: str = Field(description="The stored name (English for a factory category).", examples=["Restaurant — food"])
    description: str = Field(description="The stored description.", examples=[""])
    display_name: str = Field(description="The name to show, in the reader's language.", examples=["Restaurant — food"])
    display_description: str = Field(
        description="The description to show, in the reader's language.", examples=[""]
    )
    is_system: bool = Field(
        description="A factory category («System»); otherwise the business's own.", examples=[True]
    )
    is_active: bool = Field(description="Active: offered to choose for a product, a service or a menu.", examples=[True])


class CategoryNamedOut(CategoryOut):
    label: str = Field(
        description="How a person names the category, in the reader's language: its name and the rate it charges today "
        "in the business's country and region (Restaurant — food · 10%); its name alone without a rule.",
        examples=["Restaurant — food · 10%"],
    )


class CategoryRowOut(CategoryOut):
    rate_pct: Decimal | None = Field(
        description="The rate in force today where asked, in %, components included; empty without a rule.",
        examples=["10.00"],
    )
    operation_class: OperationClass | None = Field(
        description="Its qualification; empty without a rule.", examples=["subject"]
    )
    rate_label: str = Field(
        description="What it charges today as its list says it, in the reader's words: its rate («21 %»), or the "
        "qualification of one that charges no tax («Exempt»); empty without a rule.",
        examples=["10 %"],
    )


CategoryPage = Page[CategoryRowOut]
