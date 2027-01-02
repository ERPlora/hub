"""The line a check or a counter sale takes: a product of the catalog, a menu with its dishes, an open price or a
service."""

from decimal import Decimal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field
from pydantic import model_validator

from apps.sale.schemas.fields import (
    A_DEPARTMENT,
    A_DISH,
    A_DISH_SAID,
    A_LINE_SECTION_SAID,
    A_MEMBER,
    A_MENU,
    A_MENU_SAID,
    A_PRODUCT,
    A_PRODUCT_SAID,
    A_SERVICE,
    A_SERVICE_SAID,
    MAX_OPTIONS,
    SAY_WHICH_DEPARTMENT,
    SAY_WHICH_DISH,
    SAY_WHICH_MENU,
    SAY_WHICH_PRODUCT,
    SAY_WHICH_SERVICE,
    Cents,
    Closed,
    ModifierId,
    Note,
    Quantity,
    Said,
    _text,
)
from apps.tax.schemas.references import A_TAX_CATEGORY
from base.schemas.assistant import IN_OWN_WORDS


#: The note the model would write a guest's allergy in names the tool that marks it on the line (SALE-F41): the words
#: of adding a dish do not bring that tool. Short, because a tool taking several kinds of line repeats it in each.
ALLERGY_IS_NO_NOTE = "an allergy goes to sale.order.set_line_allergy."


class LineFields(Closed):
    quantity: Quantity = Field(
        Decimal("1"),
        description="Quantity, in the product's unit (0.532 kg); 1 by default.",
        examples=[2],
    )
    notes: Note = Field(
        "",
        description=f"Kitchen and ticket note; {ALLERGY_IS_NO_NOTE}",
        json_schema_extra=IN_OWN_WORDS,
        examples=["No ice"],
    )
    staff_id: UUID | None = Field(
        None,
        description="Who serves this line (a member of Staff); empty = the check's.",
        json_schema_extra=A_MEMBER,
    )
    is_gift: bool = Field(False, description="True: a comp, charged at 0.")
    gift_reason: _text(200) = Field("", description="Why it is a comp.", json_schema_extra=IN_OWN_WORDS)


class ProductLineIn(LineFields):
    """A line of Inventory's catalog: its price, unit and tax category come from the catalog."""

    product_id: UUID | None = Field(None, description="The product's id.", json_schema_extra=A_PRODUCT)
    product: Said | None = Field(
        None,
        title=gettext_noop("Product"),
        description="The product's SKU or name, when its id is not known.",
        json_schema_extra=A_PRODUCT_SAID,
        examples=["Espresso"],
    )
    option_ids: list[ModifierId] = Field(
        default_factory=list,
        max_length=MAX_OPTIONS,
        title=gettext_noop("Modifiers"),
        description="The options of Modifiers chosen for the product (modifier.group.for_target), in the order "
        "they were chosen; one chosen twice is named twice.",
    )

    @model_validator(mode="after")
    def _named(self):
        if self.product_id is None and self.product is None:
            raise ValueError(str(SAY_WHICH_PRODUCT))
        return self


class ComboChoiceIn(Closed):
    """A dish picked in a menu of Menus: by the choice's id, or by its product (and course)."""

    option_id: UUID | None = Field(None, title=gettext_noop("Dish"), description="The choice's id (combo.combo.for_sale).", json_schema_extra=A_DISH)
    product: Said | None = Field(
        None,
        description="The SKU or name of the product picked, when the choice's id is not known.",
        json_schema_extra=A_DISH_SAID,
        examples=["Grilled hake"],
    )
    group: Said | None = Field(
        None,
        description="The course it is picked in, when the product is in several.",
        json_schema_extra=IN_OWN_WORDS,
        examples=["Main course"],
    )
    quantity: int = Field(
        1, ge=1, le=MAX_OPTIONS, description="How many times it is picked in one menu (two coffees: 2)."
    )
    option_ids: list[ModifierId] = Field(
        default_factory=list,
        max_length=MAX_OPTIONS,
        title=gettext_noop("Modifiers"),
        description="The options of Modifiers chosen for the dish (modifier.group.for_target of its product), in the "
        "order they were chosen: the same the dish asks sold on its own. Each pick of the dish carries them all.",
    )

    @model_validator(mode="after")
    def _named(self):
        if self.option_id is None and self.product is None:
            raise ValueError(str(SAY_WHICH_DISH))
        return self


class ComboLineFields(LineFields):
    """A menu of Menus with the dishes picked: Menus checks it and prices it, and the line keeps its answer."""

    combo_id: UUID | None = Field(None, description="The menu's id (combo.combo.for_sale).", json_schema_extra=A_MENU)
    combo: Said | None = Field(
        None,
        description="The menu's name, when its id is not known.",
        json_schema_extra=A_MENU_SAID,
        examples=["Menu of the day"],
    )
    choices: list[ComboChoiceIn] = Field(
        default_factory=list,
        max_length=MAX_OPTIONS,
        title=gettext_noop("Dishes"),
        description="The dishes picked, course by course; Menus checks the courses and prices the menu.",
    )

    @model_validator(mode="after")
    def _named(self):
        if self.combo_id is None and self.combo is None:
            raise ValueError(str(SAY_WHICH_MENU))
        return self


class ComboLineIn(ComboLineFields):
    pass


class OpenLineFields(LineFields):
    """A line at an open price: typed amount, charged at a department's (or a tax category's) VAT."""

    unit_price: Cents = Field(description="The amount typed, in cents, per unit.", examples=[350])
    department_id: UUID | None = Field(
        None, title=gettext_noop("Section"), description="The department it is charged at.", json_schema_extra=A_DEPARTMENT
    )
    department: _text(60, 1) | None = Field(
        None,
        title=gettext_noop("Section"),
        description="The department's name, when its id is not known.",
        json_schema_extra=A_LINE_SECTION_SAID,
        examples=["Bakery"],
    )
    tax_category_key: _text(80, 1) | None = Field(
        None,
        description="Without departments: the tax category (key, name or alias) it is charged at.",
        json_schema_extra=A_TAX_CATEGORY,
    )
    name: _text(200) = Field(
        "",
        description="The line's name; the department's by default.",
        json_schema_extra=IN_OWN_WORDS,
        examples=["Homemade cake"],
    )

    @model_validator(mode="after")
    def _charged_somewhere(self):
        if (
            self.department_id is None
            and self.department is None
            and self.tax_category_key is None
        ):
            raise ValueError(str(SAY_WHICH_DEPARTMENT))
        return self


class OpenLineIn(OpenLineFields):
    pass


class ServiceLineFields(LineFields):
    """A line of a service of the Services app: its name, price and tax category come from it."""

    service_id: UUID | None = Field(
        None, title=gettext_noop("Service"), description="The service's id (Services).", json_schema_extra=A_SERVICE
    )
    service: Said | None = Field(
        None,
        description="The service's name, when its id is not known.",
        json_schema_extra=A_SERVICE_SAID,
        examples=["Women's haircut"],
    )
    unit_price: Cents | None = Field(
        None,
        description="Only for a service without a fixed price (from, hourly, variable, free): the amount charged "
        "per unit, in cents, within its minimum and maximum.",
        examples=[2500],
    )
    booked_price: Cents | None = Field(
        None,
        title=gettext_noop("Booked price"),
        description="The price the check's appointment booked for this service, in cents, whatever the catalog "
        "says today; without an appointment it is an open price.",
    )

    @model_validator(mode="after")
    def _named(self):
        if self.service_id is None and self.service is None:
            raise ValueError(str(SAY_WHICH_SERVICE))
        return self


class ServiceLineIn(ServiceLineFields):
    pass
