"""A ticket and its dishes as every read and write returns them; the list of tickets, the tickets of a check
and the device notices; a ticket made by hand, and what a person does with one: cancel it, rush it, mark its
dishes ready or recall them."""

import datetime as dt
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import field_validator, model_validator

from apps.kitchen.schemas.fields import (
    A_DISH,
    A_DISH_PRODUCT_SAID,
    A_PRODUCT,
    ADD_A_DISH,
    DISHES,
    EXAMPLE_CHECK_ID,
    EXAMPLE_DISH_IDS,
    EXAMPLE_PRODUCT_ID,
    MAX_ITEMS,
    SAY_WHAT_DISH,
    Destination,
    In,
    ItemStatus,
    Label,
    Note,
    Notes,
    OrderType,
    Page,
    PageIn,
    PrinterUsage,
    Priority,
    Quantity,
    Reason,
    Said,
    StationScope,
    TicketRefIn,
    TicketSort,
    TicketStatus,
    _text,
)
from base.attempt_key import AttemptIn
from base.allergens import Allergy, AllergyInDish
from base.schemas.assistant import IN_OWN_WORDS
from base.who_acted import PersonName


class ItemOut(Schema):
    id: UUID = Field(
        description="The dish's id (for a round of a check, the id of its line of Sales; for a dish of a menu, "
        "one derived from it)."
    )
    position: int = Field(description="Its place in the ticket.")
    product_id: UUID | None = Field(description="The id of its product in Inventory, if it is one.")
    name: str = Field(description="What to cook.")
    quantity: Decimal = Field(description="How many.")
    unit: str = Field(description="Unit of the quantity.")
    notes: str = Field(description="The waiter's note.")
    modifiers: list[str] = Field(
        description="The options chosen in the till, by the names the cook reads, in the order chosen."
    )
    menu_name: str = Field(
        description="The header of the menu it is a dish of (its kitchen name, else its name); empty if none."
    )
    menu_line_id: UUID | None = Field(
        description="The menu's line of the check: the dishes of one menu share it; none out of a menu."
    )
    station_id: UUID | None = Field(
        description="The station it went to; none = «No station»."
    )
    station_name: str = Field(
        description="The station's name (the live one; the frozen one if it is gone)."
    )
    station_color: str = Field(
        description="The station's colour (#RRGGBB); empty with no station."
    )
    destination: Destination = Field(
        description="both, display (screen only) or printer (paper only)."
    )
    printer_usage: PrinterUsage = Field(
        description="The printer function it prints on: kitchen or bar."
    )
    status: ItemStatus = Field(
        description="pending (not started), preparing (being cooked), ready (done), served (out of the pass), cancelled "
        "(its ticket was cancelled) or voided (the till took it off the check)."
    )
    void_reason: str = Field(description="Why the till voided it.")
    ready_at: dt.datetime | None = Field(description="When it was marked ready (ISO 8601, in UTC).")
    allergy: Allergy
    allergy_in_dish: AllergyInDish


class TicketOut(Schema):
    id: UUID = Field(description="The ticket's id.")
    number: str = Field(description="Its number, YYYYMMDD-NNNN (the business day).")
    short_number: str = Field(
        description="The last four digits, as the card shows them (#0012)."
    )
    label: str = Field(description="Where it goes (Table 4); empty: its type says it.")
    heading: str = Field(
        description="How the board heads its card: where it goes, or else its type, and its short number (Table 4 · "
        "#0012)."
    )
    order_type: OrderType = Field(description="dine_in (eat in), takeaway or delivery.")
    priority: Priority = Field(
        description="normal; rush (urgent: first on the board); or vip (sent as VIP by the till: after the rush ones, "
        "and a rush does not change it)."
    )
    status: TicketStatus = Field(
        description="pending (received, not started), preparing (being cooked), ready (waiting at the pass), served "
        "(out of the pass) or cancelled."
    )
    round_no: int = Field(description="The round of its check (1 the first).")
    waiter: PersonName = Field(description="Who sent it; empty when nobody of the staff did (an online order's round).")
    online: bool = Field(description="Its check is an online order's: the card and the paper say «Online order».")
    notes: str = Field(description="Notes of the whole ticket.")
    order_id: UUID | None = Field(
        description="The id of the check of Sales it came from; none for one made by hand."
    )
    received_at: dt.datetime = Field(
        description="When it was sent (ISO 8601, in UTC); the card's clock counts from here."
    )
    started_at: dt.datetime | None = Field(description="When the kitchen started it (ISO 8601, in UTC).")
    ready_at: dt.datetime | None = Field(description="When it was ready (ISO 8601, in UTC).")
    served_at: dt.datetime | None = Field(description="When it was served (ISO 8601, in UTC).")
    cancelled_at: dt.datetime | None = Field(description="When it was cancelled (ISO 8601, in UTC).")
    rush_count: int = Field(description="How many times it was rushed.")
    total: int = Field(
        description="Informative total of its dishes in cents of the business's currency, at the till's prices (with "
        "or without VAT, as the business enters them); the kitchen never charges.",
        json_schema_extra={"money": True},
    )
    saved: bool = Field(
        description="False for a round of Sales the kitchen shows but has not saved yet."
    )
    items: list[ItemOut] = Field(description="Its dishes, in order.")
    print_error: str | None = Field(
        None,
        description="After an action that asked for paper: why Printing refused it; none when it did not.",
    )


class TicketReprintOut(TicketOut):
    printer: str = Field(
        description="The printer whose copy waits for a device, when one waits; else the printers it went to, comma "
        "separated."
    )
    waits_for_device: bool = Field(
        description="True: a copy is queued but nothing has come out yet, as no device that prints its printer is on "
        "now (none is set up in Printing › Devices, or the ones there gave no news in the last 90 s): it waits in the "
        "queue and prints once one is."
    )


class TicketListIn(PageIn):
    search: str | None = Field(
        None, max_length=120, description="Part of the number or of the label.", examples=["Table 4"]
    )
    status: TicketStatus | None = Field(
        None,
        description="Only tickets of this status: pending, preparing, ready (at the pass), served or cancelled.",
        examples=["cancelled"],
    )
    order_type: OrderType | None = Field(
        None, description="Only tickets of this type: dine_in, takeaway or delivery.", examples=["takeaway"]
    )
    priority: Priority | None = Field(
        None, description="Only tickets of this priority: normal, rush or vip.", examples=["rush"]
    )
    sort: TicketSort = Field(
        "-received_at", description="Order: a field, «-» first for descending.", examples=["-received_at"]
    )


class TicketRowOut(Schema):
    id: UUID = Field(description="The ticket's id.")
    number: str = Field(description="Its number, YYYYMMDD-NNNN.")
    short_number: str = Field(description="Its last four digits.")
    label: str = Field(description="Where it goes.")
    order_type: OrderType = Field(description="dine_in (eat in), takeaway or delivery.")
    priority: Priority = Field(description="normal, rush (urgent) or vip.")
    status: TicketStatus = Field(
        description="pending (received, not started), preparing (being cooked), ready (waiting at the pass), served "
        "(out of the pass) or cancelled."
    )
    round_no: int = Field(description="The round of its check.")
    items_count: int = Field(
        description="How many dishes still count (not voided nor cancelled)."
    )
    total: int = Field(
        description="Informative total in cents of the business's currency, at the till's prices.",
        json_schema_extra={"money": True},
    )
    received_at: dt.datetime = Field(description="When it was sent (ISO 8601, in UTC).")
    started_at: dt.datetime | None = Field(description="When the kitchen started it (ISO 8601, in UTC).")
    ready_at: dt.datetime | None = Field(description="When it was ready (ISO 8601, in UTC).")
    served_at: dt.datetime | None = Field(description="When it was served (ISO 8601, in UTC).")
    order_id: UUID | None = Field(description="The id of the check of Sales it came from; none for one made by hand.")
    saved: bool = Field(description="False for a round the kitchen has not saved yet.")


TicketPage = Page[TicketRowOut]


class ByOrderIn(In):
    order_id: UUID = Field(description="The id of the check of Sales.", examples=[EXAMPLE_CHECK_ID])


class TicketsOut(Schema):
    tickets: list[TicketOut] = Field(
        description="The tickets of the check, the newest round first."
    )


class NoticesIn(In):
    since: dt.datetime | None = Field(
        None,
        description="Only tickets received from this instant on (ISO 8601 with its UTC offset); empty = the last 24 "
        "hours.",
        examples=["2026-10-14T20:30:00+02:00"],
    )
    limit: int = Field(20, ge=1, le=50, description="How many notices, the newest first (1 to 50).", examples=[20])


class NoticeOut(Schema):
    id: UUID = Field(description="The ticket's id, the same before and after the relay saves it.")
    at: dt.datetime = Field(description="When the ticket was received (ISO 8601, in UTC).")
    number: str = Field(description="The ticket's number, YYYYMMDD-NNNN.")
    label: str = Field(description="Where the ticket goes; empty when it has no label.")
    dish_names: str = Field(description="The dishes, separated by commas.")
    waiter: PersonName = Field(description="Who attends the check; empty when nobody is named.")


class NoticesOut(Schema):
    rows: list[NoticeOut] = Field(description="The new tickets, the newest first.")


class ManualItemIn(In):
    product_id: UUID | None = Field(
        None,
        description="The id of a product of the catalogue (Inventory).",
        json_schema_extra=A_PRODUCT,
        examples=[EXAMPLE_PRODUCT_ID],
    )
    product: Said | None = Field(
        None,
        description="A product of the catalogue by its name.",
        json_schema_extra=A_DISH_PRODUCT_SAID,
        examples=["Cheeseburger"],
    )
    name: _text(200) = Field(
        "",
        description="What to cook, when it is not a product of the catalogue.",
        json_schema_extra=IN_OWN_WORDS,
        examples=["Mixed salad"],
    )
    quantity: Quantity = Field(Decimal("1"), description="How many (up to three decimals).", examples=[2])
    notes: Note = Field("", description="A note for the cook.", json_schema_extra=IN_OWN_WORDS, examples=["No onion"])

    @model_validator(mode="after")
    def _dish_named(self):
        if self.product_id is None and not self.product and not self.name:
            raise ValueError(str(SAY_WHAT_DISH))
        return self


class TicketCreateIn(AttemptIn, In):
    order_type: OrderType | None = Field(
        None, description="dine_in, takeaway or delivery; none: the settings' default.", examples=["dine_in"]
    )
    label: Label = Field("", description="Where it goes (Staff, Table 4).", examples=["Staff"])
    notes: Notes = Field("", description="Notes for the whole ticket.", examples=["Crew meal before service"])
    items: list[ManualItemIn] = Field(
        title=DISHES,
        description="Its dishes (at least one).",
        max_length=MAX_ITEMS,
        examples=[
            [{"product": "Cheeseburger", "quantity": 2}, {"name": "Mixed salad", "notes": "Dressing on the side"}]
        ],
    )

    @field_validator("items")
    @classmethod
    def _some(cls, value):
        if not value:
            raise ValueError(str(ADD_A_DISH))
        return value


class TicketCancelIn(TicketRefIn):
    reason: Reason = Field(
        "",
        title=gettext_noop("Reason"),
        description="Why it is cancelled (it shows in the History).",
        examples=["The customers left"],
    )


class TicketRushIn(TicketRefIn):
    rush: bool = Field(True, description="True rushes it; false takes the rush away.", examples=[True])


class ItemBumpIn(TicketRefIn):
    item_ids: list[Annotated[UUID, Field(json_schema_extra=A_DISH)]] = Field(
        default_factory=list,
        title=DISHES,
        description="The dishes, by the ids their ticket gives them; empty: every dish of the ticket in the station's "
        "scope.",
        examples=[EXAMPLE_DISH_IDS],
    )
    station: StationScope


class ItemRecallIn(ItemBumpIn):
    pass
