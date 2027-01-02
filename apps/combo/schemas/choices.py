"""The choices of a course: what one is made, changed or put in order with, what a product deleted from the catalogue
takes away, and how one reads back."""

from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import model_validator

from apps.combo.schemas.fields import (
    A_PRODUCT,
    A_NEW_PRODUCT_SAID,
    A_PRODUCT_SAID,
    D_ALWAYS,
    D_CENTS,
    D_DELTA,
    EX_CHOICE_ID,
    EX_PRODUCT_ID,
    MAX_GROUPS,
    MAX_OPTIONS,
    SAY_WHICH_MENU,
    Cents,
    In,
    D_PRODUCT,
    D_PRODUCT_ID,
    NEW_PRODUCT,
    SAY_WHICH_PRODUCT,
    Delta,
    OptionIds,
    ProductIds,
    Reference,
    _named,
)
from apps.combo.schemas.on_sale import MenuLeftOut
from apps.combo.schemas.references import OptionRefIn, _ComboOfIn, _GroupOfIn
from base.schemas import assistant


class OptionIn(_GroupOfIn):
    product_id: UUID | None = Field(
        None, description=D_PRODUCT_ID, json_schema_extra=A_PRODUCT, examples=[EX_PRODUCT_ID]
    )
    product: Reference | None = Field(
        None,
        description=D_PRODUCT,
        json_schema_extra=assistant.unless_given(A_PRODUCT_SAID, "product_id"),
        examples=["Grilled hake"],
    )
    price_delta: Delta = Field(0, description=D_DELTA, examples=[200])
    is_available: bool = Field(
        True, description="false: sold out today, kept but not offered.", examples=[True]
    )
    always_on_menu: bool = Field(False, description=D_ALWAYS, examples=[False])

    @model_validator(mode="after")
    def _named_all(self):
        self._group_named()
        _named(self.product_id, self.product, SAY_WHICH_PRODUCT)
        return self


class OptionBulkIn(_GroupOfIn):
    product_ids: ProductIds = Field(
        title=gettext_noop("Products"),
        description="The products to add, by id, in the order they go in (no supplement).",
        examples=[[EX_PRODUCT_ID, "0193f2a1-3c4d-7f7e-9b6d-8c9d0e1f2a34"]],
    )

    @model_validator(mode="after")
    def _course_named(self):
        self._group_named()
        return self


class OptionPatchIn(OptionRefIn):
    """Only the fields sent change; the choice keeps its position."""

    new_product_id: UUID | None = Field(
        None,
        title=NEW_PRODUCT,
        description="Id of the product that replaces the current one.",
        json_schema_extra=A_PRODUCT,
        examples=["0193f2a1-3c4d-7f7e-9b6d-8c9d0e1f2a34"],
    )
    new_product: Reference | None = Field(
        None,
        title=NEW_PRODUCT,
        description="SKU or name of the product that replaces the current one.",
        json_schema_extra=assistant.unless_given(A_NEW_PRODUCT_SAID, "new_product_id"),
        examples=["Grilled sea bream"],
    )
    price_delta: Delta | None = Field(None, description=D_DELTA, examples=[300])
    is_available: bool | None = Field(
        None, description="false: sold out today (not offered); true: back on offer.", examples=[False]
    )
    always_on_menu: bool | None = Field(None, description=D_ALWAYS, examples=[True])


class OptionReorderIn(_GroupOfIn):
    option_ids: OptionIds = Field(
        title=gettext_noop("Choices"),
        description="Every choice of the course, by id, in the new order.",
        examples=[["0193f2a4-8f4b-7e6d-8a5c-7b8c9d0e1f23", EX_CHOICE_ID]],
    )

    @model_validator(mode="after")
    def _course_named(self):
        self._group_named()
        return self


class CourseDishesIn(In):
    group: Reference = Field(
        title=gettext_noop("Course"),
        description="The course as the menu calls it («Starters», «Mains»), never translated.",
        examples=["Mains"],
    )
    products: list[Reference] = Field(
        min_length=1,
        max_length=MAX_OPTIONS,
        title=gettext_noop("Products"),
        description="Each dish this course lists, in its order: the product's SKU or name as written, never translated "
        "nor made up.",
        examples=[["Grilled hake", "Chicken curry"]],
    )


class MenuRenewIn(_ComboOfIn):
    courses: list[CourseDishesIn] = Field(
        min_length=1,
        max_length=MAX_GROUPS,
        title=gettext_noop("Courses"),
        description="Only the courses the photo lists; the others stay as they are.",
        examples=[
            [
                {"group": "Starters", "products": ["Lentil stew", "Mixed salad"]},
                {"group": "Mains", "products": ["Grilled hake", "Chicken curry"]},
            ]
        ],
    )
    price: Cents | None = Field(
        None,
        title=gettext_noop("New closed price"),
        description="In cents, only when the photo shows a price other than the menu's.",
        examples=[1450],
    )

    @model_validator(mode="after")
    def _menu_named(self):
        _named(self.combo_id, self.combo, SAY_WHICH_MENU)
        return self


class DropProductIn(Schema):
    """The payload of Inventory's ``inventory.product.deleted`` (the rest of it is ignored)."""

    id: UUID = Field(description="The product deleted from the catalogue.")
    sku: str = Field("", title=gettext_noop("SKU"), description="Its SKU, as it was.")
    name: str = Field("", description="Its name, as it was.")


class OptionOut(Schema):
    id: UUID = Field(description="The choice's id.")
    group_id: UUID = Field(description="The id of the course it is in.")
    product_id: UUID = Field(description="Id of its product (Inventory app).")
    product_name: str = Field(description="Its product's name.")
    sku: str = Field(description="Its product's SKU; empty when it has none.")
    catalog_price: int = Field(
        description="The product's catalogue price, in cents.",
        json_schema_extra={"money": True},
    )
    price_delta: int = Field(
        description="Supplement added to the closed price when it is picked; negative makes it cheaper. " + D_CENTS,
        json_schema_extra={"money": True},
    )
    is_available: bool = Field(description="false: marked sold out today in this menu, kept but not offered.")
    always_on_menu: bool = Field(description=D_ALWAYS)
    sort_order: int = Field(description="Its position in the course, the order the till shows the choices in.")
    status: Literal[
        "offered", "sold_out", "product_inactive", "product_sold_out", "product_deleted", "not_by_unit", "untaxed"
    ] = Field(
        description="offered; sold_out (marked here); product_inactive, product_sold_out, product_deleted or "
        "not_by_unit (in Inventory); untaxed (no rate to bill it at in a menu to take away)."
    )


class OptionSavedOut(OptionOut):
    """A choice just added or changed, and how its menu is left."""

    menu_left: MenuLeftOut = Field(description="Its menu as the write leaves it, and whether the till offers it now.")


class ChoiceNamedOut(OptionOut):
    """A choice as the assistant's card names it: by its product, followed by its course and its menu."""

    group_name: str = Field(description="The name of the course the choice is in.")
    combo_name: str = Field(description="The name of the menu the choice is in.")


class DroppedOut(Schema):
    dropped: int = Field(description="Choices removed.")
