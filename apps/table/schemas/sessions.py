"""Schemas of the table checks (``table.session.*``): naming one, the list, seating, closing, moving, joining and
splitting them, and the lines of their check of Sales."""

import datetime as dt
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import model_validator

from base.reactions import Reaction

from apps.table.schemas.fields import (
    A_BROUGHT_CHECK,
    A_CHECK,
    A_CHECK_SAID,
    A_CHECK_ZONE_SAID,
    A_CUSTOMER,
    A_CUSTOMER_SAID,
    A_DESTINATION_SAID,
    A_DESTINATION_ZONE_SAID,
    A_LINE,
    A_MERGE_TARGET_SAID,
    A_MERGE_TARGET_ZONE_SAID,
    A_RESERVATION,
    A_SALES_CHECK,
    A_SEAT_SAID,
    A_SEAT_ZONE_SAID,
    A_TABLE,
    CHECK,
    DESTINATION_TABLE,
    DESTINATION_ZONE,
    EXAMPLE_CHECK_ID,
    EXAMPLE_LINE_ID,
    EXAMPLE_ORDER_ID,
    MAX_GUESTS,
    SAY_WHICH_TABLE,
    In,
    Page,
    PageIn,
    Said,
    _named,
    _text,
)
from base.who_acted import PersonName

#: The lines of a check that move to the new one when it is split (Sales' own cap).
MAX_LINES = 500

SAY_WHICH_CHECK = _("Say which check: its id, or the number of its table.")
SAY_WHERE_TO = _("Say which table it goes to: its id, or its number.")
SAY_WHICH_TARGET = _(
    "Say which table or check it joins: an id, or the number of its table."
)

SessionStatus = Literal["open", "closed", "transferred", "merged", "parked"]
SessionSort = Literal[
    "opened_at",
    "-opened_at",
    "closed_at",
    "-closed_at",
    "table_number",
    "-table_number",
    "zone_name",
    "-zone_name",
    "guests_count",
    "-guests_count",
    "paid_total",
    "-paid_total",
    "status",
    "-status",
]


Notes = _text(2000)
Guests = Annotated[int, Field(ge=1, le=MAX_GUESTS)]


class SessionRefIn(In):
    id: UUID | None = Field(None, title=CHECK, description="The table check's id.", json_schema_extra=A_CHECK)
    table: Said | None = Field(
        None,
        description="The number of the table the check is open at, when its id is not known.",
        json_schema_extra={"name_of": "id", **A_CHECK_SAID},
        examples=["4"],
    )
    zone: Said | None = Field(
        None,
        description="The table's zone, when the same number is in several zones.",
        json_schema_extra=A_CHECK_ZONE_SAID,
        examples=["Terrace"],
    )

    @model_validator(mode="after")
    def _said(self):
        _named(self.id, self.table, SAY_WHICH_CHECK)
        return self


class ByIdIn(In):
    """Deleting a closed check names it by its id alone."""

    id: UUID = Field(
        title=CHECK, description="The table check's id.", json_schema_extra=A_CHECK, examples=[EXAMPLE_CHECK_ID]
    )


class SessionListIn(PageIn):
    search: str | None = Field(
        None, max_length=20, description="Part of the table's number.", examples=["4"]
    )
    table_number: str | None = Field(
        None,
        max_length=20,
        description="Part of the table's number (the column filter).",
        examples=["12"],
    )
    status: SessionStatus | None = Field(
        None,
        description="open, closed, transferred, merged or parked; without it, every check.",
        examples=["closed"],
    )
    zone_id: UUID | None = Field(
        None, description="Only the checks of this zone's tables."
    )
    waiter_id: str | None = Field(
        None, max_length=64, description="Only the checks this person opened."
    )
    table_id: UUID | None = Field(None, description="Only the checks of this table.")
    opened_from: dt.date | None = Field(
        None, description="Opened on this business day or later.", examples=["2026-12-31"]
    )
    opened_to: dt.date | None = Field(
        None, description="Opened on this business day or earlier.", examples=["2026-12-31"]
    )
    sort: SessionSort = Field(
        "-opened_at", description="Order; a leading '-' reverses it.", examples=["-paid_total"]
    )


class SessionOut(Schema):
    id: UUID = Field(description="The table check's id.")
    table_id: UUID | None = Field(description="Its table (none when parked).")
    table_number: str | None = Field(description="Its table's number.")
    label: str = Field(
        description="Where the check is, in the reader's language: its table with its zone («5 (Terrace)»), or "
        "«Parked»."
    )
    zone_id: UUID | None = Field(description="Its table's zone.")
    zone_name: str | None = Field(description="Its zone's name.")
    order_id: UUID | None = Field(description="Its open check of Sales.")
    guests_count: int = Field(description="Guests.")
    status: SessionStatus = Field(
        description="open, closed, transferred, merged or parked."
    )
    status_label: str = Field(description="Its status as the screens name it, in the reader's language.")
    waiter_id: str = Field(description="Who opened it (serves it).")
    waiter_name: PersonName = Field(description="Their name.")
    opened_at: dt.datetime = Field(description="When it opened.")
    closed_at: dt.datetime | None = Field(description="When it ended.")
    duration: str = Field(description="How long it has been at its table, until it ended or now («70 min»).")
    notes: str = Field(description="Notes.")
    split_from_id: UUID | None = Field(description="The check it was split from.")
    transferred_from_id: UUID | None = Field(
        description="The check it was transferred from."
    )
    merged_into_id: UUID | None = Field(description="The check it was merged into.")
    paid_total: int | None = Field(
        description="What its check of Sales charged, in minor units of its currency (none yet: null).",
        json_schema_extra={"money": True},
    )
    currency: str | None = Field(
        description="ISO 4217 currency its check was charged in: its sales', never rewritten (none yet: null)."
    )
    currency_decimals: int | None = Field(
        description="The decimals of that currency as the server counts them (0 in JPY; none yet: null)."
    )
    customer_id: UUID | None = Field(description="The customer of the check, if any.")
    customer_name: str | None = Field(description="Their name.")


SessionPage = Page[SessionOut]


class SessionsOut(Schema):
    rows: list[SessionOut] = Field(description="The table checks.")


WALK_IN_OR_RESERVATION = _("Say whose reservation the party is, or that it has none: not both.")

#: Whose party sits at a table its reservations paint Reserved: one of them, or a walk-in.
PartyReservation = Annotated[
    UUID | None,
    Field(
        title=gettext_noop("Reservation"),
        description="The reservation whose party sits: only its hold of the table is spent, and Reservations marks it "
        "Seated with this check; empty = every hold already showing the table Reserved.",
        json_schema_extra=A_RESERVATION,
    ),
]
WalkIn = Annotated[
    bool,
    Field(
        title=gettext_noop("No reservation"),
        description="The party has no reservation: the reservations keep the table, Reserved again once they leave, "
        "and neither their guests nor their customer are taken.",
    ),
]


def _one_party(walk_in: bool, reservation_id: UUID | None) -> None:
    if walk_in and reservation_id is not None:
        raise ValueError(str(WALK_IN_OR_RESERVATION))


class SessionOpenIn(In):
    table_id: UUID | None = Field(None, description="The table to seat.", json_schema_extra=A_TABLE)
    table: Said | None = Field(
        None, description="The number of the table to seat, e.g. «4».", json_schema_extra=A_SEAT_SAID, examples=["4"]
    )
    zone: Said | None = Field(
        None,
        description="Its zone, when the same number is in several zones.",
        json_schema_extra=A_SEAT_ZONE_SAID,
        examples=["Terrace"],
    )
    guests_count: Guests | None = Field(
        None,
        description="How many sit; empty = the reservation's guests, else the table's seats.",
        examples=[3],
    )
    notes: Notes = Field("", description="Notes of the check.")
    order_id: UUID | None = Field(
        None,
        description="An open check of Sales to bring to the table (e.g. a bar check); empty = a new one.",
        json_schema_extra=A_BROUGHT_CHECK,
    )
    customer_id: UUID | None = Field(None, description="The customer of the check.", json_schema_extra=A_CUSTOMER)
    customer: Said | None = Field(
        None,
        title=gettext_noop("Customer"),
        description="The customer's name or phone, when the id is not known.",
        json_schema_extra=A_CUSTOMER_SAID,
        examples=["Laura Gómez", "+34 612 345 678"],
    )
    reservation_id: PartyReservation = None
    walk_in: WalkIn = False
    # Sales' own words for a check's origin: Tables requires Sales, and the mark only reads its models' metadata.
    source: Literal["pos", "online"] = Field(
        "pos",
        description="Where a new check comes from: pos, the till; online, a customer's order from their phone.",
        json_schema_extra={"choices_of": "sale.source"},
        examples=["pos"],
    )

    @model_validator(mode="after")
    def _said(self):
        _named(self.table_id, self.table, SAY_WHICH_TABLE)
        _one_party(self.walk_in, self.reservation_id)
        return self


class SessionCloseIn(SessionRefIn):
    order_id: UUID | None = Field(
        None,
        description="The check of Sales the screen saw on it: a different one now refuses the close.",
        json_schema_extra=A_SALES_CHECK,
    )
    notes: Notes | None = Field(None, description="A note added to the check's notes.")


class SessionTransferIn(SessionRefIn):
    to_table_id: UUID | None = Field(
        None, title=DESTINATION_TABLE, description="The table it goes to.", json_schema_extra=A_TABLE
    )
    to_table: Said | None = Field(
        None,
        title=DESTINATION_TABLE,
        description="The number of the table it goes to.",
        json_schema_extra=A_DESTINATION_SAID,
        examples=["6"],
    )
    to_zone: Said | None = Field(
        None,
        title=DESTINATION_ZONE,
        description="That table's zone, when its number repeats.",
        json_schema_extra=A_DESTINATION_ZONE_SAID,
        examples=["Dining room"],
    )
    reservation_id: PartyReservation = None
    walk_in: WalkIn = False

    @model_validator(mode="after")
    def _where(self):
        _named(self.to_table_id, self.to_table, SAY_WHERE_TO)
        _one_party(self.walk_in, self.reservation_id)
        return self


class SessionMergeIn(SessionRefIn):
    into_session_id: UUID | None = Field(
        None,
        title=gettext_noop("Into check"),
        description="The check that stays (another one of the same table too).",
        json_schema_extra=A_CHECK,
    )
    into_table_id: UUID | None = Field(
        None, title=DESTINATION_TABLE, description="The table whose check stays.", json_schema_extra=A_TABLE
    )
    into_table: Said | None = Field(
        None,
        title=DESTINATION_TABLE,
        description="The number of the table whose check stays.",
        json_schema_extra=A_MERGE_TARGET_SAID,
        examples=["5"],
    )
    into_zone: Said | None = Field(
        None,
        title=DESTINATION_ZONE,
        description="That table's zone, when its number repeats.",
        json_schema_extra=A_MERGE_TARGET_ZONE_SAID,
        examples=["Terrace"],
    )

    @model_validator(mode="after")
    def _where(self):
        if self.into_session_id is None:
            _named(self.into_table_id, self.into_table, SAY_WHICH_TARGET)
        return self


class SessionSplitIn(SessionRefIn):
    line_ids: list[Annotated[UUID, Field(json_schema_extra=A_LINE)]] = Field(
        default_factory=list,
        max_length=MAX_LINES,
        title=gettext_noop("Lines to move"),
        description="The lines of its check of Sales that move to the new check; none = a blank one.",
    )
    guests_count: Guests = Field(1, description="Guests of the new check.", examples=[2])
    notes: Notes = Field("", description="Notes of the new check.")


class SessionGuestsIn(SessionRefIn):
    guests_count: Guests = Field(description="How many sit now.", examples=[5])


class SessionRestoreIn(In):
    id: UUID = Field(title=CHECK, description="The parked check.", json_schema_extra=A_CHECK)
    table_id: UUID | None = Field(None, description="The table it sits at.", json_schema_extra=A_TABLE)
    table: Said | None = Field(
        None, description="The number of the table it sits at.", json_schema_extra=A_SEAT_SAID, examples=["8"]
    )
    zone: Said | None = Field(
        None,
        description="That table's zone, when its number repeats.",
        json_schema_extra=A_SEAT_ZONE_SAID,
        examples=["Dining room"],
    )
    reservation_id: PartyReservation = None
    walk_in: WalkIn = False

    @model_validator(mode="after")
    def _said(self):
        _named(self.table_id, self.table, SAY_WHICH_TABLE)
        _one_party(self.walk_in, self.reservation_id)
        return self


class SessionLinkOrderIn(SessionRefIn):
    order_id: UUID = Field(
        description="The open check of Sales that becomes the table's.", json_schema_extra=A_BROUGHT_CHECK
    )


class ByOrderIn(In):
    order_id: UUID = Field(description="The check of Sales.", examples=[EXAMPLE_ORDER_ID])


class OrderEndedIn(Reaction):
    """``sale.order.completed`` or ``sale.order.voided``: the check of Sales charged in full or voided."""

    order_id: UUID = Field(description="The check of Sales.")


class ByOrdersIn(In):
    order_ids: list[UUID] = Field(max_length=100, description="The checks of Sales, at most 100.")


class LineRefIn(In):
    id: UUID = Field(description="The line's id, in the check of Sales of a table check.", examples=[EXAMPLE_LINE_ID])


class LineOut(Schema):
    id: UUID = Field(description="The line's id.")
    name: str = Field(description="Its name, as «Split check» lists it.")
    quantity: Decimal = Field(description="Quantity.")
    unit: str = Field(description="Unit of the quantity.")


class SplitOut(Schema):
    session: SessionOut = Field(description="The check that was split.")
    new_session: SessionOut = Field(description="The new check, at the same table.")


class ClosedOut(Schema):
    closed: int = Field(description="How many table checks were closed.")
