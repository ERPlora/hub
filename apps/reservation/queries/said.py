"""What a write of Reservations takes by the words a person said, found as that write finds it (BASE-F97): the
reservation a step of its status, a change, a cancellation or a deletion takes (on the guest's behalf, only hers), the
place on the waiting list, the customer card a booking or a place on the waiting list is for, and the table a booking
or a change takes. The assistant's card names what each one finds, and the write checks it with the same read before
its card: words several records fit, or none, draw no card and the model asks which one. No tool and no route: each
read takes its data by the names its writes give them, and asks for the permission its writes ask for, no other."""

from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.permissions import refusal

from apps.customer.queries.said import said_customer
from apps.reservation.models import Reservation
from apps.reservation.queries.reservations import find_reservation, reservation_label
from apps.reservation.queries.waitlist import entry_label, find_entry
from apps.reservation.schemas.reservations import ReservationRefIn
from apps.reservation.schemas.said import (
    BookedTableIn,
    BookedTableOut,
    CustomerSaidIn,
    FoundCustomerOut,
    FoundOut,
    HerReservationIn,
)
from apps.reservation.schemas.waitlist import WaitlistRefIn
from apps.table.models import Table
from apps.table.queries.lookups import find_table
from apps.table.queries.said import found_table

CHANGE = "reservation.change_reservation"
DELETE = "reservation.delete_reservation"
NO_TABLE = {"id": None, "label": "", "zone_name": None}


def choose_table(table_id, said: str | None, zone: str | None) -> Table | None:
    """The table a booking or a change takes: by its id, else by its number and zone; none said, none."""
    if table_id is None and not said:
        return None
    return find_table(table_id, said, zone)


def _reservation(ctx: OperationContext, found: Reservation) -> dict:
    return {"id": found.pk, "label": reservation_label(ctx, found)}


def _table(data: BookedTableIn) -> dict:
    table = choose_table(data.table_id, data.table, data.zone)
    return NO_TABLE if table is None else found_table(table)


@operation(
    "reservation.reservation.named",
    kind="query",
    permission=None,  # changing or deleting reservations, checked below: what the writes it checks ask for
    input=ReservationRefIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_named_reservation(ctx: OperationContext, data: ReservationRefIn) -> dict:
    """The reservation confirmed, seated, completed, marked a no-show or deleted."""
    if not (ctx.has(CHANGE) or ctx.has(DELETE)):
        raise refusal(CHANGE)
    return _reservation(ctx, find_reservation(ctx, data))


@operation(
    "reservation.reservation.find",
    kind="query",
    permission=CHANGE,
    input=HerReservationIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_reservation(ctx: OperationContext, data: HerReservationIn) -> dict:
    """The reservation a change or a cancellation takes."""
    return _reservation(ctx, find_reservation(ctx, data))


@operation(
    "reservation.waitlist.find",
    kind="query",
    permission="reservation.change_waitlistentry",
    input=WaitlistRefIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_entry(ctx: OperationContext, data: WaitlistRefIn) -> dict:
    """The place on the waiting list marked as called, changed, converted or taken off."""
    entry = find_entry(ctx, data.id, data.guest, data.day)
    return {"id": entry.pk, "label": entry_label(ctx, entry)}


@operation(
    "reservation.reservation.table",
    kind="query",
    permission="reservation.add_reservation",
    input=BookedTableIn,
    output=BookedTableOut,
    ai=INTERNAL,
)
def find_booked_table(ctx: OperationContext, data: BookedTableIn) -> dict:
    """The table a booking takes; a zone alone takes none."""
    return _table(data)


@operation(
    "reservation.reservation.new_table",
    kind="query",
    permission=CHANGE,
    input=BookedTableIn,
    output=BookedTableOut,
    ai=INTERNAL,
)
def find_new_table(ctx: OperationContext, data: BookedTableIn) -> dict:
    """The table a change moves a reservation to; a zone alone moves it to none."""
    return _table(data)


@operation(
    "reservation.reservation.customer",
    kind="query",
    permission="reservation.add_reservation",
    input=CustomerSaidIn,
    output=FoundCustomerOut,
    ai=INTERNAL,
)
def find_booking_customer(ctx: OperationContext, data: CustomerSaidIn) -> dict:
    """The customer card a booking is for; none said, none."""
    return said_customer(ctx, data.customer_id, data.customer)


@operation(
    "reservation.waitlist.customer",
    kind="query",
    permission="reservation.change_waitlistentry",
    input=CustomerSaidIn,
    output=FoundCustomerOut,
    ai=INTERNAL,
)
def find_entry_customer(ctx: OperationContext, data: CustomerSaidIn) -> dict:
    """The customer card a place on the waiting list is for; none said, none."""
    return said_customer(ctx, data.customer_id, data.customer)
