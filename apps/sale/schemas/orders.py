"""Schemas of the open checks (``sale.order.*``): opening one, its lines, splitting and joining, discounts and
sending it to the kitchen."""

from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic.json_schema import SkipJsonSchema

from apps.sale.schemas.fields import (
    A_BOOKING,
    A_CHECK,
    A_CHECK_LINE,
    A_MEMBER,
    A_VOUCHER,
    COMBO_LINES,
    LINE,
    MAX_LINES,
    OPEN_LINES,
    SERVICE_LINES,
    Cents,
    EXAMPLE_CHECK_ID,
    EXAMPLE_LINE_ID,
    EXAMPLE_STAFF_ID,
    CheckLineId,
    Closed,
    Label,
    Note,
    OrderSource,
    OrderStatus,
    Page,
    PageIn,
    Percent,
    TypedQuantity,
    _text,
)
from apps.sale.schemas.lines import (
    ALLERGY_IS_NO_NOTE,
    ComboLineFields,
    ComboLineIn,
    OpenLineFields,
    OpenLineIn,
    ProductLineIn,
    ServiceLineFields,
    ServiceLineIn,
)
from apps.tax.schemas.references import ITS_TAX_CATEGORY
from base.allergens import AllergyInDishOut, AllergyOut
from base.attempt_key import AttemptIn
from base.written_as import WrittenAs

SERVED_BY = (
    "Who serves the check (a member of Staff): the kitchen ticket names them and its sales are theirs; empty = whoever "
    "holds the session."
)


class OrderOpenIn(Closed):
    label: Label = Field("", description="The check's title, e.g. Ana — terrace.", examples=["Table 4"])
    notes: _text(1000) = Field("", description="Notes of the check.")
    appointment_id: UUID | None = Field(
        None, description="The appointment (Appointments) this check charges.", json_schema_extra=A_BOOKING
    )
    staff_id: UUID | None = Field(None, description=SERVED_BY, json_schema_extra=A_MEMBER, examples=[EXAMPLE_STAFF_ID])
    source: Literal["pos", "online"] = Field(
        "pos", description="Where it comes from: pos, the till; online, a customer's order from their phone."
    )
    lines: list[ProductLineIn] = Field(
        default_factory=list,
        max_length=MAX_LINES,
        description="Catalog lines to start with.",
    )
    open_lines: list[OpenLineIn] = Field(
        default_factory=list,
        max_length=MAX_LINES,
        title=OPEN_LINES,
        description="Open-price lines to start with (needs the open-price permission).",
    )
    service_lines: list[ServiceLineIn] = Field(
        default_factory=list,
        max_length=MAX_LINES,
        title=SERVICE_LINES,
        description="Lines of services of the Services app to start with.",
    )
    combo_lines: list[ComboLineIn] = Field(
        default_factory=list,
        max_length=MAX_LINES,
        title=COMBO_LINES,
        description="Menus of the Menus app to start with, each with its dishes.",
    )


class OrderRefIn(Closed):
    order_id: UUID = Field(description="The open check's id.", json_schema_extra=A_CHECK, examples=[EXAMPLE_CHECK_ID])


class BillNoteOut(Schema):
    order_id: UUID = Field(description="The open check.")
    bill_printed_at: datetime = Field(
        description="When its bill was first printed: its table shows «Bill requested» until the check is closed."
    )


class OrderAddLineIn(AttemptIn, ProductLineIn):
    order_id: UUID = Field(description="The open check's id.", json_schema_extra=A_CHECK, examples=[EXAMPLE_CHECK_ID])


class OrderAddOpenLineIn(AttemptIn, OpenLineFields):
    order_id: UUID = Field(description="The open check's id.", json_schema_extra=A_CHECK, examples=[EXAMPLE_CHECK_ID])
    # Out of the schema the assistant, the API docs and the automation editor read: only another module sends it.
    is_service: SkipJsonSchema[bool] = Field(
        False, description="True for a charge that is not cooked, such as a delivery charge: the kitchen never gets it."
    )


class OrderAddServiceLineIn(AttemptIn, ServiceLineFields):
    order_id: UUID = Field(description="The open check's id.", json_schema_extra=A_CHECK, examples=[EXAMPLE_CHECK_ID])


class OrderAddComboLineIn(AttemptIn, ComboLineFields):
    order_id: UUID = Field(description="The open check's id.", json_schema_extra=A_CHECK, examples=[EXAMPLE_CHECK_ID])


class OrderLineRefIn(Closed):
    order_id: UUID = Field(description="The open check's id.", json_schema_extra=A_CHECK, examples=[EXAMPLE_CHECK_ID])
    line_id: UUID = Field(
        title=LINE, description="The line's id.", json_schema_extra=A_CHECK_LINE, examples=[EXAMPLE_LINE_ID]
    )


class OrderApplyVoucherIn(OrderLineRefIn):
    grant_id: UUID = Field(
        title=gettext_noop("Voucher"),
        description="The voucher sold (Services) whose session pays the line: one of the customer's, read with "
        "service.grant.tender_options.",
        json_schema_extra=A_VOUCHER,
        examples=["0195a1b7-4e3c-7a92-b5d8-0f1e2d3c4b5a"],
    )


class OrderUpdateLineIn(OrderLineRefIn):
    quantity: TypedQuantity | None = Field(None, description="New quantity; empty keeps it.", examples=[3])
    is_gift: bool | None = Field(
        None, description="True: a comp; false: charged again; empty keeps it."
    )
    gift_reason: _text(200) | None = Field(None, description="Why it is a comp.", examples=["Regular customer"])
    notes: Note | None = Field(
        None, description=f"New note; empty text clears it; absent keeps it; {ALLERGY_IS_NO_NOTE}"
    )


class OrderSetLineStaffIn(OrderLineRefIn):
    staff_id: UUID | None = Field(
        description="Who did it (a member of Staff); empty = the check's professional.",
        json_schema_extra=A_MEMBER,
        examples=[EXAMPLE_STAFF_ID],
    )


class OrderVoidLineIn(OrderLineRefIn):
    reason: _text(255, 1) = Field(
        description="Why a line already sent to the kitchen is voided.", examples=["Sent to the wrong table"]
    )


class OrderSplitIn(Closed):
    order_id: UUID = Field(description="The check to split.", json_schema_extra=A_CHECK, examples=[EXAMPLE_CHECK_ID])
    line_ids: list[CheckLineId] = Field(
        default_factory=list,
        max_length=MAX_LINES,
        title=gettext_noop("Lines to move"),
        description="Lines that move to the new check; none = a blank one.",
        examples=[[EXAMPLE_LINE_ID]],
    )
    label: Label = Field("", description="The new check's title.", examples=["Table 4 · Ana"])


class OrderMergeIn(Closed):
    from_order_id: UUID = Field(
        title=gettext_noop("From check"),
        description="The check that is absorbed (it ends voided).",
        json_schema_extra=A_CHECK,
        examples=["0195a3c9-8d1a-7b2c-a3e4-5f6a7b8c9d0e"],
    )
    to_order_id: UUID = Field(
        title=gettext_noop("Into check"),
        description="The check that stays with every line.",
        json_schema_extra=A_CHECK,
        examples=[EXAMPLE_CHECK_ID],
    )


class OrderSetDiscountIn(Closed):
    order_id: UUID = Field(description="The open check's id.", json_schema_extra=A_CHECK, examples=[EXAMPLE_CHECK_ID])
    discount_percent: Percent = Field(
        description="Ticket discount in %, 0 to 100; 0 removes it.", examples=[10]
    )
    discount_amount: Cents | None = Field(
        None, description="Fixed ticket discount in cents; empty keeps the one it has.", examples=[500]
    )


class OrderSetLineDiscountIn(OrderLineRefIn):
    discount_percent: Percent = Field(
        description="Line discount in %, 0 to 100; 0 removes it.", examples=[15]
    )


class OrderSetLabelIn(Closed):
    order_id: UUID = Field(description="The open check's id.", json_schema_extra=A_CHECK, examples=[EXAMPLE_CHECK_ID])
    label: Label = Field(description="Its title, e.g. Table 4 or Ana — terrace.", examples=["Table 4"])


class OrderSetStaffIn(Closed):
    order_id: UUID = Field(description="The open check's id.", json_schema_extra=A_CHECK, examples=[EXAMPLE_CHECK_ID])
    staff_id: UUID | None = Field(description=SERVED_BY, json_schema_extra=A_MEMBER, examples=[EXAMPLE_STAFF_ID])


class OrderSetAppointmentIn(Closed):
    order_id: UUID = Field(description="The open check's id.", json_schema_extra=A_CHECK, examples=[EXAMPLE_CHECK_ID])
    appointment_id: UUID | None = Field(
        description="The appointment it charges; empty unlinks it.",
        json_schema_extra=A_BOOKING,
        examples=["0195a2e8-6a1c-7d43-8f52-9b0c1d2e3f4a"],
    )


class OrderFireIn(Closed):
    order_id: UUID = Field(
        description="The open check whose pending lines go to the kitchen.",
        json_schema_extra=A_CHECK,
        examples=[EXAMPLE_CHECK_ID],
    )
    label: Label = Field(
        "", description="What the kitchen reads as the check's name, e.g. Table 4.", examples=["Table 4"]
    )
    # The kitchen's own words: it requires Sales and the mark only reads its models' metadata, no data of it.
    channel: Literal["dine_in", "takeaway", "delivery"] = Field(
        "dine_in",
        title=gettext_noop("Order type"),
        description="dine_in, takeaway or delivery.",
        json_schema_extra={"choices_of": "kitchen.order_type"},
    )
    priority: _text(20) = Field(
        "", title=gettext_noop("Priority"), description="Priority the kitchen shows, e.g. urgent.", examples=["urgent"]
    )
    waiter: _text(128) = Field(
        "",
        title=gettext_noop("Served by"),
        description="Who attends the check as the till names it («Atiende»); empty: who sends it.",
    )


class OrderListIn(PageIn):
    status: OrderStatus | None = Field(
        "open", description="Only checks of this status; open by default.", examples=["open"]
    )
    search: str | None = Field(None, max_length=120, description="Part of the title.", examples=["terrace"])


class ModifierPickOut(Schema):
    option_id: UUID = Field(description="The option of Modifiers chosen.")
    group_id: UUID = Field(description="Its group.")
    group_name: str = Field(description="Its group's name, when it was ordered.")
    name: str = Field(description="Its name, as the receipt prints it.")
    kitchen_name: str = Field(description="What the kitchen reads.")
    price_delta: int = Field(description="Its supplement in cents, frozen when it was ordered.", json_schema_extra={"money": True})
    tax_category_key: str | None = Field(
        description="Its own tax category; null = the dish's.", json_schema_extra=ITS_TAX_CATEGORY
    )
    own_line: bool = Field(description="True: charged on a child line of its own (another tax category).")


class ModifierLineOut(Schema):
    option_id: UUID = Field(description="The option charged on a line of its own.")
    name: str = Field(description="Its name.")
    tax_category_key: str = Field(description="Its tax category: the child line's.", json_schema_extra=ITS_TAX_CATEGORY)
    unit_price: int = Field(description="Its price in cents, frozen when it was ordered.", json_schema_extra={"money": True})
    quantity: int = Field(description="How many per unit of the dish.")


class ComboDishOut(AllergyInDishOut):
    option_id: UUID = Field(description="The choice of Menus picked.")
    group_name: str = Field(description="Its course, when it was ordered.")
    product_id: UUID = Field(description="Its product (Inventory).")
    product_name: str = Field(description="Its name.")
    category_id: UUID | None = Field(description="Its product's first category.")
    is_service: bool = Field(description="A service product never moves stock.")
    quantity: int = Field(description="Picks of it in one menu.")
    price_delta: int = Field(description="Its supplement in cents, frozen when it was ordered.", json_schema_extra={"money": True})
    tax_category_key: str | None = Field(
        description="Its tax category when the menu is split.", json_schema_extra=ITS_TAX_CATEGORY
    )
    amount: int | None = Field(description="Its part of one menu's amount, in cents, when the menu is split.", json_schema_extra={"money": True})
    modifiers: list[str] = Field(description="The options of Modifiers chosen for it, by name, in the order chosen.")


class ComboLineOut(Schema):
    combo_id: UUID = Field(description="The menu of Menus.")
    kitchen_name: str = Field(description="What the kitchen reads as the menu's name.")
    supply_kind: Annotated[str, WrittenAs(Literal["service", "goods"])] = Field(
        description="service (eaten in) or goods (to take away)."
    )
    split: bool = Field(
        description="True: charged as one line per dish, each at its own tax category and part of the amount."
    )
    components: list[ComboDishOut] = Field(description="Its dishes, course by course.")


class OrderLineOut(AllergyOut):
    id: UUID = Field(description="The line's id.")
    position: int = Field(description="Its place in the check.")
    product_id: UUID | None = Field(description="Inventory's product, if it is one.")
    department_id: UUID | None = Field(
        description="The department of an open price, if it is one."
    )
    name: str = Field(description="Name.")
    sku: str = Field(description="SKU.")
    is_service: bool = Field(description="A service never moves stock.")
    unit: str = Field(description="Unit of the quantity.")
    quantity: Decimal = Field(description="Quantity.")
    unit_price: int = Field(
        description="Frozen price in cents, per price_quantity of pricing_unit.", json_schema_extra={"money": True}
    )
    price_quantity: Decimal = Field(description="Quantity the price refers to.")
    pricing_unit: str = Field(description="Unit the price refers to.")
    tax_category_key: str = Field(description="Its tax category.", json_schema_extra=ITS_TAX_CATEGORY)
    discount_percent: Decimal = Field(description="Line discount in %.")
    discount_approved: bool = Field(
        description="A manager approved a discount over the cap."
    )
    is_gift: bool = Field(description="A comp.")
    gift_reason: str = Field(description="Why it is a comp.")
    notes: str = Field(description="Note.")
    staff_id: UUID | None = Field(description="Who serves it; empty = the check's.")
    service_id: UUID | None = Field(description="Services' service, if it is one.")
    paid_by_voucher: bool = Field(
        description="A session of a customer's voucher pays it: it is charged at 0."
    )
    voucher_session_id: UUID | None = Field(
        description="The voucher session (Services) that pays it."
    )
    voucher_grant_id: UUID | None = Field(description="The voucher sold that pays it.")
    voucher_name: str = Field(description="The voucher's name, as it was applied.")
    voucher_remaining: int | None = Field(
        description="Sessions the voucher had left after this one when applied; null = unlimited."
    )
    voucher_hold_until: datetime | None = Field(
        description="Until when the session stays held for the line (one day)."
    )
    line_total: int = Field(
        description="Provisional amount in cents, before the ticket discount.", json_schema_extra={"money": True}
    )
    gift_amount: int = Field(
        description="A comp: what it would charge were it not one, in cents, the amount the till strikes through; "
        "0 for a line that is not a comp.",
        json_schema_extra={"money": True},
    )
    round_no: int = Field(description="Kitchen round it was sent in; 0 = pending.")
    fired_at: datetime | None = Field(description="When it was sent to the kitchen.")
    modifiers: list[ModifierPickOut] = Field(
        description="The options of Modifiers chosen, frozen when it was ordered, in the order chosen."
    )
    modifier_lines: list[ModifierLineOut] = Field(
        description="The options of another tax category: each one charged on a child line of its own."
    )
    kitchen_text: str = Field(description="What the kitchen reads under the dish (+CHEESE, -ONION).")
    combo: ComboLineOut | None = Field(
        description="A menu of Menus: its dishes and how it is charged, frozen when it was ordered."
    )


class OrderOut(Schema):
    id: UUID = Field(description="The check's id.")
    status: OrderStatus = Field(description="open, completed or voided.")
    source: OrderSource = Field(description="How it was opened: pos (the till), counter or online (a customer's order).")
    label: str = Field(description="Title.")
    notes: str = Field(description="Notes.")
    appointment_id: UUID | None = Field(description="The appointment it charges.")
    staff_id: UUID | None = Field(None, description=SERVED_BY)
    staff_name: str = Field("", description="Their name, as Staff said it when they were chosen; empty for «me».")
    discount_percent: Decimal = Field(description="Ticket discount in %.")
    discount_amount: int = Field(description="Fixed ticket discount in cents.", json_schema_extra={"money": True})
    discount_approved: bool = Field(
        description="A manager approved a ticket discount over the cap."
    )
    provisional_total: int = Field(
        description="What is left to charge in cents, with its ticket discount, as the till's Total (provisional).",
        json_schema_extra={"money": True},
    )
    version: int = Field(
        description="Goes up with every change: a charge sent with an older one is refused."
    )
    lines_count: int = Field(description="How many lines are left to charge.")
    created_at: datetime = Field(description="When it was opened.")
    updated_at: datetime = Field(description="When it last changed.")
    lines: list[OrderLineOut] = Field(description="The lines left to charge, in order.")
    merged_into_id: UUID | None = Field(
        None,
        description="A check joined with another (sale.order.merge) ends voided and names here the check that stays; "
        "null otherwise.",
    )
    already: bool = Field(
        False,
        description="Opening a check of an appointment that already has one open answers that one: true, "
        "nothing was added to it.",
    )


#: The statuses Tables shows a table with (Sales does not require Tables).
TableStatusNow = Literal["available", "occupied", "reserved", "blocked", "inactive"]


class CheckTableOut(Schema):
    label: str = Field(description="The table with its zone, as Tables names it: «5 (Terrace)».")
    status_now: TableStatusNow = Field(
        description="How the table is now, without this check.", json_schema_extra={"choices_of": "table.shown_status"}
    )
    open_checks: int = Field(description="How many other checks are still open at it.")


class OrderVoidedOut(OrderOut):
    table: CheckTableOut | None = Field(
        None, description="The table the check was at and how it is now; null: it was at none the reader may see."
    )


class OrderRow(Schema):
    id: UUID = Field(description="The check's id.")
    status: OrderStatus = Field(description="open, completed or voided.")
    label: str = Field(description="Title.")
    provisional_total: int = Field(
        description="What is left to charge in cents, with its ticket discount (provisional).", json_schema_extra={"money": True}
    )
    lines_count: int = Field(description="Lines left to charge.")
    appointment_id: UUID | None = Field(description="The appointment it charges.")
    created_at: datetime = Field(description="When it was opened.")
    updated_at: datetime = Field(description="When it last changed.")


OrderPage = Page[OrderRow]


class SplitLineOut(Schema):
    order: OrderOut = Field(description="The check after the split.")
    new_line_ids: list[UUID] = Field(
        description="The lines created (the one split keeps its id)."
    )


class OrderSplitOut(Schema):
    order: OrderOut = Field(description="The check split.")
    new_order: OrderOut = Field(description="The new check with the lines that moved.")


class OrderFireOut(Schema):
    order: OrderOut = Field(description="The check after sending.")
    round_no: int = Field(description="The kitchen round just sent.")
    lines_count: int = Field(description="Lines sent.")
