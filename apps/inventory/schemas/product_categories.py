"""Schemas of the links between a product and its categories."""

from uuid import UUID

from ninja import Field, Schema
from pydantic import model_validator

from apps.inventory.schemas.fields import (
    A_CATEGORY,
    A_CATEGORY_CHECKED,
    EXAMPLE_CATEGORY_ID,
    EXAMPLE_PRODUCT_ID,
    SAY_WHICH_CATEGORY,
    Page,
    PageIn,
    Said,
    _ProductLineRef,
)
from base.schemas import assistant


class ProductCategoryListIn(PageIn):
    search: str | None = Field(
        None,
        max_length=200,
        description="Part of the product's name or SKU, or of the category's name.",
        examples=["café"],
    )
    product_id: UUID | None = Field(
        None, description="Only the categories of this product, by its id.", examples=[EXAMPLE_PRODUCT_ID]
    )
    category_id: UUID | None = Field(
        None, description="Only the products of this category, by its id.", examples=[EXAMPLE_CATEGORY_ID]
    )


class CategoryLinkRefIn(Schema):
    """The category a product is put in or taken out of: by ``category_id``, or by its name or slug (``category``)."""

    category_id: UUID | None = Field(
        None, description="The category's id.", json_schema_extra=A_CATEGORY, examples=[EXAMPLE_CATEGORY_ID]
    )
    category: Said | None = Field(
        None,
        description="The category's name or slug, when its id is not known.",
        json_schema_extra=assistant.unless_given(A_CATEGORY_CHECKED, "category_id"),
        examples=["Desayunos"],
    )

    @model_validator(mode="after")
    def _category_named(self):
        if self.category_id is None and self.category is None:
            raise ValueError(str(SAY_WHICH_CATEGORY))
        return self


class ProductCategoryIn(CategoryLinkRefIn, _ProductLineRef):
    pass


class ProductCategoryOut(Schema):
    product_id: UUID = Field(description="The product's id.")
    category_id: UUID = Field(description="The id of one of its categories.")


ProductCategoryPage = Page[ProductCategoryOut]


class ProductCategoryLinkOut(ProductCategoryOut):
    changed: bool = Field(
        description="False when nothing changed (the link was already there, or was not)."
    )
