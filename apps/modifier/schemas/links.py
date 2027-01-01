"""The links of a group: the product or the category it hangs from, said to apply it or let it go, all of them replaced
at once, how one reads back, and the categories and products the group form marks."""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import ConfigDict, model_validator

from apps.modifier.schemas.fields import (
    A_CATEGORY,
    A_CATEGORY_SAID,
    A_GROUP,
    A_GROUP_SAID,
    A_LINK,
    A_PRODUCT,
    A_PRODUCT_SAID,
    APPLIES_TO,
    CATEGORIES,
    PRODUCTS,
    SAY_WHICH_GROUP,
    PageIn,
    Said,
    _Input,
    of_a_link,
)
from base.schemas.assistant import unless_given

SAY_WHICH_CATEGORY = _("Say which category: its id, or its name.")
SAY_ONE_TARGET = _("Say one product or one category: its id, or its name.")
SAY_WHICH_LINK = _("Say which link: its id, or the group and the product or category.")

TargetKind = Literal["product", "category"]


class LinkListIn(PageIn):
    group_id: UUID | None = Field(None, description="Only the links of this group.")
    group: Said | None = Field(
        None, description="Only the links of the group with this name.", examples=["Sauces"]
    )
    product_id: UUID | None = Field(
        None, description="Only the links to this product.", examples=["0193a1c3-1a2b-7c3d-8e4f-5a6b7c8d9e0f"]
    )
    category_id: UUID | None = Field(
        None, description="Only the links to this category."
    )


class _Target(_Input):
    product_id: UUID | None = Field(
        None,
        description="The product's id.",
        json_schema_extra=A_PRODUCT,
        examples=["0193a1c3-1a2b-7c3d-8e4f-5a6b7c8d9e0f"],
    )
    product: Said | None = Field(
        None,
        description="The product's SKU or name, when its id is not known.",
        json_schema_extra=A_PRODUCT_SAID,
        examples=["Classic burger"],
    )
    category_id: UUID | None = Field(
        None,
        description="The category's id.",
        json_schema_extra=A_CATEGORY,
        examples=["0193a1c3-2b3c-7d4e-9f5a-6b7c8d9e0f1a"],
    )
    category: Said | None = Field(
        None,
        description="The category's name, when its id is not known.",
        json_schema_extra=A_CATEGORY_SAID,
        examples=["Burgers"],
    )

    def _targets(self) -> int:
        product = self.product_id is not None or self.product is not None
        category = self.category_id is not None or self.category is not None
        return int(product) + int(category)


class LinkIn(_Target):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"group": "Sauces", "product": "Classic burger"},
                {
                    "group_id": "0193a1c3-3c4d-7e5f-8a6b-7c8d9e0f1a2b",
                    "category_id": "0193a1c3-2b3c-7d4e-9f5a-6b7c8d9e0f1a",
                },
            ],
        }
    )

    group_id: UUID | None = Field(None, description="The group's id.", json_schema_extra=A_GROUP)
    group: Said | None = Field(
        None,
        description="The group's name, when its id is not known (e.g. «Sauces»).",
        json_schema_extra=A_GROUP_SAID,
    )

    @model_validator(mode="after")
    def _named(self):
        if self.group_id is None and self.group is None:
            raise ValueError(str(SAY_WHICH_GROUP))
        if self._targets() != 1:
            raise ValueError(str(SAY_ONE_TARGET))
        return self


class LinkRefIn(_Target):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"id": "0193a1c3-6f7a-7b8c-9d9e-0f1a2b3c4d5e"},
                {"group": "Sauces", "product": "Classic burger"},
            ],
        }
    )

    product_id: UUID | None = Field(
        None, description="The product's id.", json_schema_extra=unless_given(A_PRODUCT, "id")
    )
    product: Said | None = Field(
        None,
        description="The product's SKU or name, when its id is not known.",
        json_schema_extra=of_a_link("product"),
    )
    category_id: UUID | None = Field(
        None, description="The category's id.", json_schema_extra=unless_given(A_CATEGORY, "id")
    )
    category: Said | None = Field(
        None,
        description="The category's name, when its id is not known.",
        json_schema_extra=of_a_link("category"),
    )
    id: UUID | None = Field(
        None,
        title=APPLIES_TO,
        description="The link's id.",
        json_schema_extra=A_LINK,
        examples=["0193a1c3-6f7a-7b8c-9d9e-0f1a2b3c4d5e"],
    )
    group_id: UUID | None = Field(None, description="The group's id.", json_schema_extra=unless_given(A_GROUP, "id"))
    group: Said | None = Field(
        None,
        description="The group's name, when its id is not known.",
        json_schema_extra=of_a_link("group"),
    )

    @model_validator(mode="after")
    def _named(self):
        if self.id is None and (
            (self.group_id is None and self.group is None) or self._targets() != 1
        ):
            raise ValueError(str(SAY_WHICH_LINK))
        return self


class LinkReplaceIn(_Input):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "group": "Sauces",
                    "category_ids": ["0193a1c3-2b3c-7d4e-9f5a-6b7c8d9e0f1a"],
                    "product_ids": ["0193a1c3-1a2b-7c3d-8e4f-5a6b7c8d9e0f"],
                },
            ],
        }
    )

    group_id: UUID | None = Field(None, description="The group's id.", json_schema_extra=A_GROUP)
    group: Said | None = Field(
        None,
        description="The group's name, when its id is not known (e.g. «Sauces»).",
        json_schema_extra=A_GROUP_SAID,
    )
    category_ids: list[Annotated[UUID, Field(json_schema_extra=A_CATEGORY)]] = Field(
        default_factory=list,
        title=CATEGORIES,
        description="Every category the group applies to, by id: the ones it applies to now and are left out stop "
        "carrying it; empty, none.",
    )
    product_ids: list[Annotated[UUID, Field(json_schema_extra=A_PRODUCT)]] = Field(
        default_factory=list,
        title=PRODUCTS,
        description="Every product the group applies to, by id: the ones it applies to now and are left out stop "
        "carrying it; empty, none.",
    )

    @model_validator(mode="after")
    def _named(self):
        if self.group_id is None and self.group is None:
            raise ValueError(str(SAY_WHICH_GROUP))
        return self


class LinkCatalogIn(_Input):
    group_id: UUID | None = Field(
        None,
        description="The group whose links are marked; without it, nothing is marked.",
        examples=["0193a1c3-3c4d-7e5f-8a6b-7c8d9e0f1a2b"],
    )


class CategoryRefIn(_Input):
    id: UUID | None = Field(None, description="The category's id.", examples=["0193a1c3-2b3c-7d4e-9f5a-6b7c8d9e0f1a"])
    category: Said | None = Field(
        None,
        description="The category's name, when its id is not known.",
        json_schema_extra={"name_of": "id"},
        examples=["Burgers"],
    )

    @model_validator(mode="after")
    def _named(self):
        if self.id is None and self.category is None:
            raise ValueError(str(SAY_WHICH_CATEGORY))
        return self


class DropIn(Schema):
    """Inventory's payload of a deleted product or category, as it comes (extra keys are ignored)."""

    id: UUID = Field(description="The id of the deleted product or category.")


class LinkOut(Schema):
    id: UUID = Field(description="The link's id.")
    group_id: UUID = Field(description="The group.")
    group_name: str = Field(description="The group's name.")
    target_kind: TargetKind = Field(description="product or category.")
    product_id: UUID | None = Field(description="The product, when it hangs from one.")
    product_name: str | None = Field(description="The product's name.")
    product_sku: str | None = Field(description="The product's SKU.")
    category_id: UUID | None = Field(
        description="The category, when it hangs from one."
    )
    category_name: str | None = Field(description="The category's name.")
    created_at: datetime = Field(description="When it was linked.")


class LinkDetailOut(LinkOut):
    label: str = Field(description="How a person tells it apart: its group and what it hangs from, «Sauces · Burger».")


class CategoryRefOut(Schema):
    id: UUID = Field(description="The category's id.")
    name: str = Field(description="Its name, as Inventory shows it.")


class DropOut(Schema):
    dropped: int = Field(description="How many links were dropped.")


class CatalogEntryOut(Schema):
    id: UUID = Field(description="The category's or the product's id.")
    name: str = Field(description="Its name, as Inventory shows it.")
    linked: bool = Field(description="Whether the group asked for applies to it.")


class CatalogProductOut(CatalogEntryOut):
    sku: str = Field(description="The product's SKU: two products may share a name, never a SKU.")


class LinkCatalogOut(Schema):
    categories: list[CatalogEntryOut] = Field(description="Inventory's categories that are not deleted, by name.")
    products: list[CatalogProductOut] = Field(description="Inventory's products that are not deleted, by name.")
