"""Schemas of the reads that find what a write of Price lists takes by the words a person said, each with the names that
write gives its data: the assistant's card reads them by those names, and the write checks them before its card."""

from uuid import UUID

from ninja import Field, Schema
from pydantic import ValidationInfo, field_validator

from apps.pricing.schemas.fields import (
    D_GROUP,
    D_LIST,
    D_LIST_ID,
    D_PRODUCT,
    D_PRODUCT_ID,
    D_SERVICE,
    D_SERVICE_ID,
    SAY_WHICH_LIST,
    In,
    Said,
    _named,
)


class ListSaidIn(In):
    price_list_id: UUID | None = Field(None, description=D_LIST_ID)
    price_list: Said | None = Field(None, validate_default=True, description=D_LIST)

    @field_validator("price_list")
    @classmethod
    def _list_named(cls, value: str | None, info: ValidationInfo) -> str | None:
        return _named(value, info, "price_list_id", SAY_WHICH_LIST)


class ProductSaidIn(In):
    product_id: UUID | None = Field(None, description=D_PRODUCT_ID)
    product: Said | None = Field(None, description=D_PRODUCT)


class ServiceSaidIn(In):
    service_id: UUID | None = Field(None, description=D_SERVICE_ID)
    service: Said | None = Field(None, description=D_SERVICE)


class CategorySaidIn(In):
    category_id: UUID | None = Field(None, description="The category's id (Inventory).")
    category: Said | None = Field(None, description="The category's name, when its id is not known.")


class GroupSaidIn(In):
    customer_group_id: UUID | None = Field(None, description="The customer group's id (Customers).")
    customer_group: Said | None = Field(None, description=D_GROUP)


class FoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when nothing was said.")
    name: str = Field(description="Its name, as its own app says it; empty when nothing was said.")
