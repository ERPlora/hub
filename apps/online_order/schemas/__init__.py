"""Input and output schemas of Online orders' operations (OpenAPI, live params, 422 per field).

A table is said as Tables says it (``apps.table.schemas.tables.TableRefIn``: its id, or its number and, if the number
repeats, its zone), so the assistant's card names it as the floor plan does. The table's page names it by the code its
QR carries, and reads only what a customer may see of the menu: never a cost, a stock, a tax or what the kitchen reads."""

from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import AfterValidator, BeforeValidator, ConfigDict, StringConstraints, model_validator
from pydantic.json_schema import SkipJsonSchema

from apps.online_order.models_delivery import POSTAL_CODE_LENGTH
from base.allergens import AllergensOut
from base.attempt_key import AttemptIn
from base.sensitive import CUSTOMER_CONTACT
from base.schemas.assistant import names

from .measures import LineQuantity, LineUnitOut, MeasureOut

#: A price in the currency's minor unit, which the page writes in the business's money.
MONEY = {"money": True}


class TableCodeListIn(Schema):
    model_config = ConfigDict(extra="forbid")

    limit: int = Field(50, ge=1, le=100, description="How many tables to return (1 to 100).")
    offset: int = Field(0, ge=0, description="How many tables to skip, to read the next pages.")


class TableCodeOut(Schema):
    table_id: UUID = Field(description="The table's id, in Tables.")
    table: str = Field(description="The table as the floor plan names it: its number with its zone («5 (Terrace)»).")
    number: str = Field(description="The table's number.")
    zone_name: str | None = Field(description="The table's zone, if it has one.")
    code: str | None = Field(description="The code its QR carries; none until its QR is generated the first time.")
    url: str | None = Field(description="The address of the table's page, which its QR opens; none without a code.")
    issued_at: datetime | None = Field(description="When its code was generated; none without a code.")


class TableCodePage(Schema):
    rows: list[TableCodeOut] = Field(description="The tables of this page, in the floor plan's order.")
    total: int = Field(description="How many tables there are, across every page.")
    limit: int = Field(description="The page size asked for.")
    offset: int = Field(description="The tables skipped before this page.")


class PublicCodeIn(Schema):
    model_config = ConfigDict(extra="forbid")

    code: str | None = Field(
        None,
        min_length=1,
        max_length=32,
        description="The code the table's QR carries; none on the page to order ahead.",
    )


class PublicOptionsIn(PublicCodeIn):
    product_id: UUID = Field(description="A dish of the menu, or of a set menu on it.")


class MenuItemOut(MeasureOut, AllergensOut):
    id: UUID = Field(description="The dish, a product of Inventory.")
    name: str = Field(description="Its name.")
    description: str = Field(description="What it is, under its name; empty: nothing said.")
    price: int = Field(description="Its price.", json_schema_extra=MONEY)
    image_url: str = Field(description="Where its photo is served; empty: it has none.")


class MenuGroupOut(Schema):
    name: str = Field(description="The category's name; empty for the dishes in none.")
    items: list[MenuItemOut] = Field(description="Its dishes, by name.")


class MenuChoiceOut(AllergensOut):
    id: UUID = Field(description="The dish as the set menu offers it: what the order names when it is picked.")
    product_id: UUID = Field(description="Its product, whose options are read as a dish's.")
    name: str = Field(description="The dish one picks.")
    price_delta: int = Field(description="What picking it adds to the menu's price.", json_schema_extra=MONEY)


class MenuCourseOut(Schema):
    id: UUID = Field(description="The course.")
    name: str = Field(description="The course («Starters»).")
    min_choices: int = Field(description="Dishes to pick at least.")
    max_choices: int = Field(description="Dishes to pick at most.")
    allow_repeat: bool = Field(description="Whether one dish may be picked more than once.")
    choices: list[MenuChoiceOut] = Field(description="The dishes on offer, those sold out left out.")


class MenuComboOut(Schema):
    id: UUID = Field(description="The menu, of Menus and combos.")
    name: str = Field(description="Its name.")
    price: int = Field(description="Its closed price.", json_schema_extra=MONEY)
    image_url: str = Field(description="Where its photo is served; empty: it has none.")
    courses: list[MenuCourseOut] = Field(description="Its courses, in their order.")


class MenuZoneOut(Schema):
    postal_codes: list[str] = Field(description="The postal codes the zone delivers to, as they are kept.")
    min_order: int = Field(description="What the dishes must add up to, without the charge.", json_schema_extra=MONEY)
    delivery_fee: int = Field(description="What delivering there costs; 0, free.", json_schema_extra=MONEY)


class PublicMenuOut(Schema):
    business_name: str = Field(description="The business's name, as erplora.com registered it; empty in a demo.")
    table_number: str | None = Field(description="The table's number; none on the page to order ahead.")
    zone_name: str | None = Field(description="The table's zone, if it has one.")
    ordering_open: bool = Field(
        description="Whether the table may send orders now: false outside the opening hours when the business takes "
        "orders only within them."
    )
    pickup_off: bool = Field(
        description="Whether ordering ahead for pickup is off because the business turned it off; with delivery off "
        "too, only the business's name comes. Always false for a table."
    )
    delivery_off: bool = Field(
        description="Whether ordering ahead for delivery is off: turned off, or without delivery zones. Always false "
        "for a table."
    )
    delivery_zones: list[MenuZoneOut] = Field(
        description="Where it delivers, while ordering ahead for delivery is on: each zone's postal codes, minimum and "
        "charge. None for a table."
    )
    groups: list[MenuGroupOut] = Field(description="The dishes on sale shown on the menu, by category in their order.")
    combos: list[MenuComboOut] = Field(description="The menus on sale; none while Menus and combos is off.")
    quoted_total: bool = Field(
        description="Whether the order's total is asked of online_order.public.quote: the business's prices do not "
        "carry the VAT, so each price shown comes with it and the till adds it once on each rate's lines."
    )


class OptionOut(AllergensOut):
    id: UUID = Field(description="The option: what the order names when it is chosen.")
    name: str = Field(description="The option («Aioli»).")
    price_delta: int = Field(description="What it adds to the dish's price.", json_schema_extra=MONEY)


class OptionGroupOut(Schema):
    id: UUID = Field(description="The group.")
    name: str = Field(description="The group («Sauces»).")
    min_choices: int = Field(description="Options to choose at least; 1 or more = required.")
    max_choices: int = Field(description="Options to choose at most; 0 = no ceiling.")
    allow_repeat: bool = Field(description="Whether one option may be chosen more than once.")
    options: list[OptionOut] = Field(description="Its options, in their order.")


class PublicOptionsOut(Schema):
    product_id: UUID = Field(description="The dish.")
    groups: list[OptionGroupOut] = Field(description="Its modifier groups; none while Modifiers is off.")


#: The most lines an order sends, and the most options or set-menu dishes a line names.
MAX_LINES = 50
MAX_PICKS = 20
#: The most units of one line.
MAX_QUANTITY = 20
ONE_THING = "A line is a dish (product_id, with its option_ids) or a set menu (combo_id, with its choices)."


class SendChoiceIn(Schema):
    model_config = ConfigDict(extra="forbid")

    option_id: UUID = Field(description="A dish of a set menu's course, as the menu names it.")
    quantity: int = Field(1, ge=1, le=MAX_QUANTITY, description="How many times it is picked in one set menu.")
    option_ids: list[UUID] = Field(
        default_factory=list, max_length=MAX_PICKS, description="The dish's options chosen, in the order chosen."
    )


class SendLineIn(Schema):
    """A dish or a set menu as the customer picked it: by ids only, never a price."""

    model_config = ConfigDict(extra="forbid")

    product_id: UUID | None = Field(None, description="A dish of the menu.")
    option_ids: list[UUID] = Field(
        default_factory=list, max_length=MAX_PICKS, description="The dish's options chosen, in the order chosen."
    )
    combo_id: UUID | None = Field(None, description="A set menu of the menu.")
    choices: list[SendChoiceIn] = Field(
        default_factory=list, max_length=MAX_PICKS, description="The set menu's dishes picked, course by course."
    )
    quantity: LineQuantity = Field(
        Decimal(1),
        description="How many of it in its unit: whole portions, at most 20, of a dish sold by the unit and of a set "
        "menu; of a dish sold by a measure, that measure on its unit's step (0.532 kg).",
    )
    notes: str = Field("", max_length=200, description="A note for the kitchen («no salt»).")

    @model_validator(mode="after")
    def _one_thing(self):
        dish = self.product_id is not None and not self.choices
        set_menu = self.combo_id is not None and not self.option_ids
        if (self.product_id is None) == (self.combo_id is None) or not (dish or set_menu):
            raise ValueError(ONE_THING)
        return self


TIME_OF_DAY = r"^([01][0-9]|2[0-3]):[0-5][0-9]$"
#: A time of today, HH:MM. Left empty it is a missing value, so its field says it is required, as an empty name does.
TimeOfDay = Annotated[str, StringConstraints(min_length=1, pattern=TIME_OF_DAY)]


class PickupIn(Schema):
    """Who orders ahead for pickup, and when they come today."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=100, description="The customer's name.")
    phone: str = Field(min_length=1, max_length=30, description="The customer's phone, as they typed it.")
    time: TimeOfDay = Field(description="When they pick it up today, HH:MM on the business's clock.")


def _without_spaces(value):
    """A postal code as kept: without its spaces and in capitals, so «sw1a 1aa» and «SW1A1AA» are the same one."""
    return "".join(value.split()).upper() if isinstance(value, str) else value


PostalCode = Annotated[
    str,
    BeforeValidator(_without_spaces),
    StringConstraints(min_length=1, max_length=POSTAL_CODE_LENGTH),
    # The business's own words: the assistant's card says each one as written.
    Field(json_schema_extra={"own_words": True}),
]


class DeliveryIn(PickupIn):
    """Who orders delivery, where it goes, and when it is delivered today."""

    time: TimeOfDay = Field(description="When it is delivered today, HH:MM on the business's clock.")
    address: str = Field(min_length=1, max_length=255, description="Where it goes: street, number, floor and door.")
    postal_code: PostalCode = Field(description="The address's postal code, which chooses the delivery zone.")


WHERE = "An order names a table's code, or without one the pickup or the delivery details."


class PublicSendIn(PublicCodeIn, AttemptIn):
    lines: list[SendLineIn] = Field(min_length=1, max_length=MAX_LINES, description="What the table orders.")
    pickup: PickupIn | None = Field(None, description="Without a table's code: who orders ahead for pickup, and when.")
    delivery: DeliveryIn | None = Field(
        None, description="Without a table's code: who orders delivery, where it goes, and when."
    )
    # Out of the OpenAPI and of automations: only the page's order sheet sends it.
    shown_total: SkipJsonSchema[int | None] = Field(
        None, ge=0, description="The total the page showed; another one now saves nothing."
    )

    @model_validator(mode="after")
    def _a_table_or_ahead(self):
        if [self.code, self.pickup, self.delivery].count(None) != 2:
            raise ValueError(WHERE)
        return self


class PublicSentOut(Schema):
    id: UUID = Field(description="The order.")
    status: str = Field(
        description="accepted: it went into the table's open check; pending: it waits for the staff to accept it."
    )
    total: int = Field(description="What it comes to, as the server priced it.", json_schema_extra=MONEY)


class OrderListIn(Schema):
    model_config = ConfigDict(extra="forbid")

    limit: int = Field(50, ge=1, le=100, description="How many orders to return (1 to 100).")
    offset: int = Field(0, ge=0, description="How many orders to skip, to read the next pages.")


class OrderRefIn(Schema):
    model_config = ConfigDict(extra="forbid")

    id: UUID = Field(title=gettext_noop("Order"),
        description="The order, as online_order.order.list gives it.",
        json_schema_extra=names("online_order.order.get", name=("label",)),
    )


class WaitingLineOut(LineUnitOut):
    name: str = Field(description="The dish or the set menu.")
    picks: list[str] = Field(description="Its options, or the set menu's dishes («2× Lentils» when picked twice).")
    notes: str = Field(description="The customer's note for the kitchen; empty: none.")


class WaitingOrderOut(Schema):
    id: UUID = Field(description="The order.")
    channel: Literal["dine_in", "takeaway", "delivery"] = Field(
        description="dine_in: a table's order; takeaway: ordered for pickup; delivery: ordered for delivery."
    )
    table_id: UUID | None = Field(description="Its table, in Tables; none when ordered ahead.")
    table: str | None = Field(
        description="The table as the floor plan names it: its number with its zone («5 (Terrace)»); none if it was "
        "deleted."
    )
    number: str | None = Field(description="The table's number; none if it was deleted.")
    zone_name: str | None = Field(description="The table's zone, if it has one.")
    customer_name: str | None = Field(description="Who ordered it ahead, from their card; none for a table's.")
    customer_phone: str | None = Field(
        description="Their phone, from their card; none for a table's.", json_schema_extra=CUSTOMER_CONTACT
    )
    pickup_at: datetime | None = Field(description="When it is picked up or delivered; none for a table's.")
    address: str | None = Field(description="Where it is delivered; none unless for delivery, empty once erased.")
    postal_code: str | None = Field(description="The address's postal code; none unless for delivery.")
    delivery_fee: int | None = Field(
        description="The delivery charge, in cents, in its total; none unless for delivery.", json_schema_extra=MONEY
    )
    lines: list[WaitingLineOut] = Field(description="What it orders, in the order sent.")
    total: int = Field(
        description="What it comes to at the menu's prices, with the delivery charge, in cents.", json_schema_extra=MONEY
    )
    created_at: datetime = Field(description="When it was sent.")


class OrderOut(WaitingOrderOut):
    label: str = Field(
        description="The order as the staff names it: its table («5 (Terrace)»), «Deleted table», or who ordered it "
        "ahead."
    )
    status: Literal["pending", "accepted", "rejected", "cancelled"] = Field(
        description="pending: it waits for the staff; accepted: it is in its table's check; rejected; cancelled by "
        "its customer."
    )


class WaitingOrderPage(Schema):
    rows: list[WaitingOrderOut] = Field(description="The orders of this page, oldest first.")
    total: int = Field(description="How many orders are waiting, across every page.")
    limit: int = Field(description="The page size asked for.")
    offset: int = Field(description="The orders skipped before this page.")


class WaitingCountIn(Schema):
    model_config = ConfigDict(extra="forbid")


class WaitingCountOut(Schema):
    count: int = Field(description="How many orders are waiting for the staff.")


#: The most orders a phone asks about at once: those it sent from its table's page.
MAX_SENT = 50


class PublicOrdersIn(PublicCodeIn):
    ids: list[UUID] = Field(
        min_length=1, max_length=MAX_SENT, description="The orders this phone sent from the table, as the send answered."
    )


class PublicOrderOut(Schema):
    id: UUID = Field(description="The order.")
    status: Literal["pending", "accepted", "rejected", "cancelled"] = Field(
        description="pending: the staff has yet to decide it; accepted: it is in the table's check; rejected; "
        "cancelled by the customer."
    )
    channel: Literal["dine_in", "takeaway", "delivery"] = Field(description="What it was ordered for.")
    time: str | None = Field(description="When it is picked up or delivered, the business's HH:MM; none for a table's.")
    lines: list[WaitingLineOut] = Field(description="What it orders, in the order sent.")
    total: int = Field(description="At the menu's prices, with the delivery charge.", json_schema_extra=MONEY)
    created_at: datetime = Field(description="When it was sent.")


class PublicOrdersOut(Schema):
    orders: list[PublicOrderOut] = Field(
        description="Those of the ids that are the code's table's, or ordered ahead without one, newest first."
    )


class OrderDecidedOut(Schema):
    id: UUID = Field(description="The order.")
    status: Literal["accepted", "rejected"] = Field(
        description="accepted: it is in its table's check and the kitchen has it; rejected: nothing of it is."
    )
    sale_order_id: UUID | None = Field(None, description="The check it went into, in Sales; none when rejected.")


class NoIn(Schema):
    model_config = ConfigDict(extra="forbid")


class SettingsIn(Schema):
    model_config = ConfigDict(extra="forbid")

    auto_accept: bool | None = Field(
        None,
        description="Every order a table sends from its QR goes into the table's check and on to the kitchen on its "
        "own, the first one of a table without a check too; off, that first one waits for the staff.",
    )
    only_when_open: bool | None = Field(
        None, description="Tables may send orders only within the business's opening hours (Schedules)."
    )
    pickup_orders: bool | None = Field(
        None,
        description="Customers may order ahead for pickup from the business's pickup address; off, that address says "
        "the business is not taking pickup orders now.",
    )
    delivery_orders: bool | None = Field(
        None,
        description="Customers may order ahead for delivery to the postal codes of the delivery zones; off, nobody "
        "can order delivery.",
    )


class SettingsOut(Schema):
    auto_accept: bool = Field(description="Orders go in on their own, the first one of a table without a check too.")
    only_when_open: bool = Field(description="Tables send orders only within the business's opening hours.")
    pickup_orders: bool = Field(description="Customers may order ahead for pickup from the pickup address.")
    delivery_orders: bool = Field(description="Customers may order ahead for delivery to the delivery zones.")
    pickup_url: str = Field(
        description="The pickup address, the business's one for ordering ahead for pickup: it has no table's code and "
        "never changes."
    )
    hours_confirmed: bool = Field(
        description="Whether the business's usual week in Schedules is its own; false while it is the default one "
        "nobody confirmed (Monday to Friday, 9:00 to 18:00)."
    )


#: The most a zone's minimum or fee holds: the largest whole number its column keeps.
MAX_AMOUNT = 2_147_483_647
#: The most postal codes one zone is written with at once.
MAX_POSTAL_CODES = 1000


#: A zone's postal codes, once each and in order.
PostalCodes = Annotated[
    list[PostalCode], Field(min_length=1, max_length=MAX_POSTAL_CODES), AfterValidator(lambda codes: sorted(set(codes)))
]
ZoneName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Amount = Annotated[int, Field(ge=0, le=MAX_AMOUNT, json_schema_extra=MONEY)]
POSTAL_CODES = "The postal codes it delivers to, as the customer writes them; each one in one zone at most."
MINIMUM = "What the dishes must add up to, in cents, without the delivery charge; 0, no minimum."
FEE = "What delivering costs, in cents; 0, free."
#: The name a card gives the zone's postal codes, which no model field names.
POSTAL_CODES_TITLE = gettext_noop("Postal codes")


class DeliveryZoneListIn(Schema):
    model_config = ConfigDict(extra="forbid")

    limit: int = Field(50, ge=1, le=100, description="How many zones to return (1 to 100).")
    offset: int = Field(0, ge=0, description="How many zones to skip, to read the next pages.")


class DeliveryZoneIn(Schema):
    model_config = ConfigDict(extra="forbid")

    name: ZoneName = Field(description="The zone's name, e.g. Centre.")
    postal_codes: PostalCodes = Field(title=POSTAL_CODES_TITLE, description=POSTAL_CODES)
    min_order: Amount = Field(0, description=MINIMUM)
    delivery_fee: Amount = Field(0, description=FEE)


class DeliveryZoneRefIn(Schema):
    model_config = ConfigDict(extra="forbid")

    id: UUID = Field(title=gettext_noop("Delivery zone"),
        description="The delivery zone, by its id (find it with online_order.delivery_zone.list).",
        json_schema_extra=names("online_order.delivery_zone.get"),
    )


class DeliveryZonePatchIn(DeliveryZoneRefIn):
    name: ZoneName | None = Field(None, description="The new name.")
    postal_codes: PostalCodes | None = Field(
        None,
        title=POSTAL_CODES_TITLE,
        description="Every postal code of the zone, which replace the ones it has: to add one, send it with the ones "
        "it already has.",
    )
    min_order: Amount | None = Field(None, description=MINIMUM)
    delivery_fee: Amount | None = Field(None, description=FEE)


class DeliveryZoneOut(Schema):
    id: UUID = Field(description="The delivery zone.")
    name: str = Field(description="Its name.")
    postal_codes: list[str] = Field(description="Its postal codes, in order.")
    min_order: int = Field(description=MINIMUM, json_schema_extra=MONEY)
    delivery_fee: int = Field(description=FEE, json_schema_extra=MONEY)


class DeliveryZonePage(Schema):
    rows: list[DeliveryZoneOut] = Field(description="The zones of this page, by name.")
    total: int = Field(description="How many zones there are, across every page.")
    limit: int = Field(description="The page size asked for.")
    offset: int = Field(description="The zones skipped before this page.")


class DeliveryZoneDeletedOut(Schema):
    id: UUID = Field(description="The delivery zone deleted.")
