"""Schemas of the reads that find what a write of Kitchen takes by the words a person said, each with the names that
write gives its data: the assistant's card reads them by those names, and the write checks them before its card."""

from uuid import UUID

from ninja import Field, Schema

from apps.kitchen.schemas.fields import In, Said
from apps.kitchen.schemas.tickets import ManualItemIn


class ProductSaidIn(In):
    product_id: UUID | None = Field(None, description="The product's id.")
    product: Said | None = Field(None, description="The product's name or SKU, when its id is not known.")


class CategorySaidIn(In):
    category_id: UUID | None = Field(None, description="The category's id.")
    category: Said | None = Field(None, description="The category's name, when its id is not known.")


class DishesSaidIn(In):
    items: list[ManualItemIn] = Field(description="The dishes of a ticket made by hand, in order.")


class FoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when nothing was said.")
    name: str = Field(description="Its name; empty when nothing was said.")


class DishesFoundOut(Schema):
    ids: list[UUID] = Field(description="The products of the dishes that name one, in order.")
    names: list[str] = Field(description="Their names, in that order.")
