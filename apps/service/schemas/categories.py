"""Schemas of the service categories."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from ninja import Field, Schema

from apps.service.schemas.fields import (
    A_CATEGORY,
    A_PARENT_SAID,
    EX_CATEGORY_ID,
    CategoryRefIn,
    Icon,
    In,
    LongText,
    Name,
    Order,
    Page,
    PageIn,
    Said,
)
from base.schemas.shapes import Colour

CategorySort = Literal[
    "sort_order",
    "-sort_order",
    "name",
    "-name",
    "parent_name",
    "-parent_name",
    "service_count",
    "-service_count",
]


class CategoryListIn(PageIn):
    search: str | None = Field(None, max_length=200, description="Part of the name.", examples=["colour"])
    parent_id: UUID | None = Field(
        None, description="Only the categories inside this one, by its id.", examples=[EX_CATEGORY_ID]
    )
    sort: CategorySort = Field(
        "sort_order",
        description="Order (by order, then name); a leading '-' reverses it.",
        examples=["name"],
    )


class CategoryIn(In):
    name: Name = Field(
        description="The category's name; unique among the live ones, ignoring case.", examples=["Colour"]
    )
    description: LongText = Field("", description="Free description.", examples=["Tints, highlights and balayage."])
    parent_id: UUID | None = Field(
        None, description="The category it goes inside, by id; none = a root category.", json_schema_extra=A_CATEGORY
    )
    parent: Said | None = Field(
        None, description="The category it goes inside, by name.", json_schema_extra=A_PARENT_SAID, examples=["Hair"]
    )
    icon: Icon = Field(
        "", description="An Iconify icon name (ion:cut-outline), or empty.", examples=["ion:color-palette-outline"]
    )
    color: Colour = Field("", description="A colour #rrggbb, or empty.", examples=["#8e44ad"])
    sort_order: Order = Field(0, description="Order in the lists (lowest first).", examples=[2])


class CategoryPatchIn(CategoryRefIn):
    """Only the fields sent change; ``parent_id: null`` makes it a root category."""

    name: Name | None = Field(None, description="New name.", examples=["Colour and highlights"])
    description: LongText | None = Field(None, description="New description.")
    parent_id: UUID | None = Field(
        None, description="New parent by id; null makes it a root category.", json_schema_extra=A_CATEGORY,
        examples=[None],
    )
    parent: Said | None = Field(None, description="New parent by name.", json_schema_extra=A_PARENT_SAID)
    icon: Icon | None = Field(None, description="New icon: an Iconify icon name, or empty.")
    color: Colour | None = Field(None, description="New colour #rrggbb, or empty.", examples=["#c0392b"])
    sort_order: Order | None = Field(None, description="New order in the lists (lowest first).", examples=[1])


class CategoryOut(Schema):
    id: UUID = Field(description="The category's id.")
    name: str = Field(description="The category's name.")
    description: str = Field(description="Free description; empty for none.")
    parent_id: UUID | None = Field(description="The id of the category it is inside; null = a root category.")
    parent_name: str | None = Field(description="The name of the category it is inside; null = a root category.")
    icon: str = Field(description="An Iconify icon name (ion:cut-outline); empty for none.")
    color: str = Field(description="A colour #rrggbb; empty for none.")
    sort_order: int = Field(description="Order in the lists (lowest first).")
    service_count: int = Field(description="Offered services in it.")
    created_at: datetime = Field(description="When it was created (ISO 8601, with its time zone).")
    updated_at: datetime = Field(description="When it last changed (ISO 8601, with its time zone).")


CategoryPage = Page[CategoryOut]
