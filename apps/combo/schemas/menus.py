"""Menus: their list, what one is made or changed with, and how one reads back."""

import datetime as dt
from typing import Literal
from uuid import UUID

from ninja import Field, Schema

from apps.combo.schemas.courses import GroupOut
from apps.combo.schemas.fields import (
    D_CENTS,
    D_CREATED,
    D_PRICE,
    D_PUBLISHED,
    D_SUPPLY,
    D_TAX,
    D_UPDATED,
    VAT_CATEGORY,
    Cents,
    Direction,
    In,
    KitchenName,
    Name,
    Order,
    Page,
    PageIn,
    Search,
    SupplyKind,
    TaxKey,
)
from apps.combo.schemas.on_sale import BlockerOut
from apps.combo.schemas.references import ComboRefIn
from apps.tax.schemas.references import A_TAX_CATEGORY
from base.attempt_key import AttemptIn
from base.recovery import ImageInCopyIn


class ComboListIn(PageIn):
    search: Search | None = Field(
        None, description="Text to look for in the name or the kitchen name.", examples=["menu"]
    )
    name: Search | None = Field(
        None, description="Keep the menus whose name contains this.", examples=["Kids"]
    )
    supply_kind: SupplyKind | None = Field(
        None, description="Keep the menus sold this way: service (eaten in) or goods.", examples=["service"]
    )
    is_active: bool | None = Field(
        None,
        description="true: only the menus on sale; false: only the withdrawn ones.",
        examples=[True],
    )
    sort: Literal["sort_order", "name", "price", "supply_kind", "is_active", "id"] = (
        Field(
            "sort_order",
            description="Column to sort by; the name and the id break ties.",
            examples=["price"],
        )
    )
    dir: Direction = Field("asc", description="asc or desc.", examples=["desc"])


class ComboIn(In):
    name: Name = Field(description="The menu's name on the till («Menu of the day»).", examples=["Menu of the day"])
    kitchen_name: KitchenName = Field(
        "", description="Name on the kitchen ticket; empty uses the name.", examples=["DAY MENU"]
    )
    price: Cents = Field(description=D_PRICE, examples=[1390])
    supply_kind: SupplyKind = Field("service", description=D_SUPPLY, examples=["service"])
    tax_category_key: TaxKey | None = Field(
        None, title=VAT_CATEGORY, description=D_TAX, json_schema_extra=A_TAX_CATEGORY, examples=["restaurant.food"]
    )
    sort_order: Order = Field(
        0, description="Position on the list of menus and on the till.", examples=[1]
    )
    is_active: bool = Field(
        True, description="On sale: false keeps it on the list but off the till.", examples=[True]
    )


class ComboCreateIn(AttemptIn, ComboIn):
    pass


class ComboRecoverIn(ComboIn, ImageInCopyIn):
    """A menu of a separate copy the business no longer has: what ``combo.combo.create`` takes and the image it showed
    there."""

    stands_for: UUID = Field(description="The menu of the copy it is made again for, by its id there.")


class ComboPatchIn(ComboRefIn):
    """Only the fields sent change."""

    name: Name | None = Field(None, description="New name.", examples=["Weekend menu"])
    kitchen_name: KitchenName | None = Field(
        None, description="New kitchen name; empty uses the name.", examples=["WEEKEND"]
    )
    price: Cents | None = Field(None, description="New closed price, in cents.", examples=[1590])
    supply_kind: SupplyKind | None = Field(None, description=D_SUPPLY, examples=["goods"])
    tax_category_key: TaxKey | None = Field(
        None, title=VAT_CATEGORY, json_schema_extra=A_TAX_CATEGORY,
        description=D_TAX + " Empty clears it (only to take away).",
        examples=["restaurant.food"],
    )
    sort_order: Order | None = Field(None, description="New position on the list.", examples=[2])
    is_active: bool | None = Field(
        None, description="Put on sale (true) or withdraw from the till (false).", examples=[False]
    )
    is_published: bool | None = Field(None, description=D_PUBLISHED, examples=[True])


class ComboOut(Schema):
    id: UUID = Field(description="The menu's id.")
    name: str = Field(description="The menu's name on the till.")
    kitchen_name: str = Field(description="Its name on the kitchen ticket; empty: the kitchen reads its name.")
    price: int = Field(
        description="The closed price, before the supplements of the picks. " + D_CENTS,
        json_schema_extra={"money": True},
    )
    supply_kind: SupplyKind = Field(description=D_SUPPLY)
    tax_category_key: str | None = Field(
        description="Key of the tax category of the whole menu (e.g. `restaurant.food`); null when it has none."
    )
    tax_category_name: str | None = Field(description="That tax category's name, as Taxes shows it; null without one.")
    sort_order: int = Field(description="Its position on the list of menus and on the till.")
    is_active: bool = Field(description="On sale: false keeps it on the list but off the till.")
    is_published: bool = Field(description="Shown on the menus' public page while the till offers it.")
    group_count: int = Field(description="How many courses it has.")
    image: str = Field(
        description="Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, "
        "or empty."
    )
    image_url: str = Field(description="Where the Hub serves its image; empty: it has none (show its initials).")
    created_at: dt.datetime = Field(description=D_CREATED)
    updated_at: dt.datetime = Field(description=D_UPDATED)


ComboPage = Page[ComboOut]


class ComboDetailOut(ComboOut):
    groups: list[GroupOut] = Field(description="Its courses, in the order the till asks them, each with its choices.")
    sellable: bool = Field(description="Whether the till offers it now.")
    blockers: list[BlockerOut] = Field(description="Why the till does not offer it.")
