"""The till: the menus on sale, what a customer picks of one, and what the menu charges once priced."""

import json
from typing import Annotated, Any, Literal
from uuid import UUID

from ninja import Field, Schema
from pydantic import BeforeValidator, model_validator

from apps.combo.models import MAX_PICKS
from apps.combo.schemas.dish_options import MAX_DISH_OPTIONS, DishOptionIn, DishOptionOut
from apps.combo.schemas.fields import (
    D_CENTS,
    EX_CHOICE_ID,
    MAX_GROUPS,
    MAX_OPTIONS,
    NOT_A_PICK,
    SAY_WHICH_PICK,
    Cents,
    In,
    Page,
    PageIn,
    Reference,
    Search,
    SupplyKind,
    _named,
)
from apps.combo.schemas.references import ComboRefIn
from apps.tax.schemas.references import ITS_TAX_CATEGORY
from base.allergens import AllergensOut


class ForSaleIn(PageIn):
    limit: int = Field(
        50, ge=1, le=50, description="How many menus to return (1 to 50).", examples=[20]
    )
    search: Search | None = Field(
        None, description="Text to look for in the menu's name.", examples=["menu"]
    )


class ChoiceIn(In):
    option_id: UUID | None = Field(None, description="Id of the choice picked.", examples=[EX_CHOICE_ID])
    product: Reference | None = Field(
        None,
        description="SKU or name of the product picked, without the choice's id: in the person's own words, never translated.",
        examples=["Lentil stew"],
    )
    group: Reference | None = Field(
        None, description="The course it is picked in, when the product is in several.", examples=["Starters"]
    )
    quantity: int = Field(
        1, ge=1, le=MAX_PICKS, description="How many times it is picked (two coffees: 2).", examples=[1]
    )
    options: list[DishOptionIn] = Field(
        default_factory=list,
        max_length=MAX_DISH_OPTIONS,
        description="The options of Modifiers chosen for the dish, as modifier.selection.resolve valued them: each "
        "pick of the dish carries them all, and their price adds to the menu's amount.",
    )

    @model_validator(mode="after")
    def _pick_named(self):
        _named(self.option_id, self.product, SAY_WHICH_PICK)
        return self


def _json_pick(value: Any) -> Any:
    """A pick in a query string is a JSON object per ``choices`` (``{"product": "Flan"}``)."""
    if isinstance(value, str):
        try:
            return json.loads(value)
        except json.JSONDecodeError:
            raise ValueError(str(NOT_A_PICK)) from None
    return value


Pick = Annotated[ChoiceIn, BeforeValidator(_json_pick)]


class ResolveIn(ComboRefIn):
    choices: list[Pick] = Field(
        default_factory=list,
        max_length=MAX_GROUPS * MAX_OPTIONS,
        description="What the customer picked.",
        examples=[[{"product": "Lentil stew"}, {"product": "Grilled hake"}, {"product": "Water", "quantity": 1}]],
    )
    amount: Cents | None = Field(
        None,
        description="The amount ordered on an open check, in cents: it is split instead of today's price, and "
        "the dishes are not asked to be on offer again.",
        examples=[1590],
    )
    channel: Literal["dine_in", "takeaway", "delivery"] | None = Field(
        None,
        description="How this line is sold (Ventas' order channel): dine_in is billed as eaten in, takeaway and "
        "delivery as to take away; empty follows the menu's own setting.",
        examples=["dine_in"],
    )


class SaleOptionOut(AllergensOut):
    id: UUID = Field(description="The choice's id.")
    product_id: UUID = Field(description="Id of its product (Inventory app).")
    product_name: str = Field(description="Its product's name.")
    sku: str = Field(description="Its product's SKU; empty when it has none.")
    price_delta: int = Field(
        description="Supplement added to the closed price when it is picked; negative makes it cheaper. " + D_CENTS,
        json_schema_extra={"money": True},
    )


class SaleGroupOut(Schema):
    id: UUID = Field(description="The course's id.")
    name: str = Field(description="The course's name («Starters»).")
    min_choices: int = Field(description="Minimum picks: 1 or more makes it compulsory, 0 optional.")
    max_choices: int = Field(description="Maximum picks; 0 means no limit.")
    allow_repeat: bool = Field(description="Whether the same choice may be picked more than once.")
    options: list[SaleOptionOut] = Field(description="Its choices on offer now, in their order.")


class SaleComboOut(Schema):
    id: UUID = Field(description="The menu's id.")
    name: str = Field(description="The menu's name on the till.")
    kitchen_name: str = Field(description="Its name on the kitchen ticket; empty: the kitchen reads its name.")
    price: int = Field(
        description="The closed price, before the supplements of the picks. " + D_CENTS,
        json_schema_extra={"money": True},
    )
    supply_kind: SupplyKind = Field(description="How it is sold: service (eaten in) or goods (to take away).")
    tax_category_key: str | None = Field(
        description="The tax category its single line is billed at, a menu eaten in; empty when it is split among its "
        "dishes, each at its own.",
        json_schema_extra=ITS_TAX_CATEGORY,
    )
    sort_order: int = Field(description="Its position on the till.")
    image: str = Field(
        description="Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, "
        "or empty."
    )
    image_url: str = Field(description="Where the Hub serves its image; empty: it has none (show its initials).")
    groups: list[SaleGroupOut] = Field(description="Its courses, in the order the till asks them.")


SaleComboPage = Page[SaleComboOut]


class ComponentOut(Schema):
    option_id: UUID = Field(description="The id of the choice picked.")
    group_id: UUID = Field(description="The id of the course it was picked in.")
    group_name: str = Field(description="That course's name.")
    product_id: UUID = Field(description="Id of its product (Inventory app).")
    product_name: str = Field(description="Its product's name.")
    sku: str = Field(description="Its product's SKU; empty when it has none.")
    category_id: UUID | None = Field(description="The product's first category.")
    is_service: bool = Field(description="A service product never moves stock.")
    quantity: int = Field(description="Picks of it in one menu.")
    price_delta: int = Field(description="Supplement of one pick, in cents.", json_schema_extra={"money": True})
    catalog_price: int = Field(description="The product's catalogue price, in cents: the weight of the split.", json_schema_extra={"money": True})
    tax_category_key: str | None = Field(
        description="The tax category of this dish in this line: its product's own, or its takeaway counterpart when "
        "the line is billed to take away.",
        json_schema_extra=ITS_TAX_CATEGORY,
    )
    amount: int | None = Field(description="Its part of the menu's amount, in cents, when the menu is split.", json_schema_extra={"money": True})
    options: list[DishOptionOut] = Field(description="The options of Modifiers chosen for it, in the order chosen.")


class ResolvedOut(Schema):
    combo_id: UUID = Field(description="The menu's id.")
    name: str = Field(description="The menu's name.")
    kitchen_name: str = Field(description="Its name on the kitchen ticket; empty: the kitchen reads its name.")
    supply_kind: SupplyKind = Field(
        description="How this line is billed, after its channel: service (eaten in) or goods (to take away)."
    )
    price: int = Field(description="Today's closed price, in cents.", json_schema_extra={"money": True})
    supplements: int = Field(description="The supplements of the picks, in cents.", json_schema_extra={"money": True})
    amount: int = Field(
        description="What the menu charges: the amount ordered, or price plus supplements plus the dishes' options.",
        json_schema_extra={"money": True},
    )
    split: bool = Field(
        description="true: one sale line per component, each at its own tax category and amount."
    )
    tax_category_key: str | None = Field(
        description="The tax category of the single line; null when split.", json_schema_extra=ITS_TAX_CATEGORY
    )
    components: list[ComponentOut] = Field(description="Each dish picked, in the order of the courses.")
