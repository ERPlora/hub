"""Schemas of the reads that find what a write of Modifiers takes by the words a person said, each with the names that
write gives its data: the assistant's card reads them by those names, and the write checks them before its card."""

from uuid import UUID

from ninja import Field, Schema
from pydantic import model_validator

from apps.modifier.schemas.fields import SAY_WHICH_GROUP, Said, _Input


class GroupSaidIn(_Input):
    group_id: UUID | None = Field(None, description="The group's id.")
    group: Said | None = Field(None, description="The group's name, when its id is not known.")

    @model_validator(mode="after")
    def _said(self):
        if self.group_id is None and self.group is None:
            raise ValueError(str(SAY_WHICH_GROUP))
        return self


class ProductSaidIn(_Input):
    product_id: UUID | None = Field(None, description="The product's id.")
    product: Said | None = Field(None, description="The product's SKU or name, when its id is not known.")


class CategorySaidIn(_Input):
    category_id: UUID | None = Field(None, description="The category's id.")
    category: Said | None = Field(None, description="The category's name, when its id is not known.")


class FoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when nothing was said.")
    name: str = Field(description="Its name; empty when nothing was said.")
