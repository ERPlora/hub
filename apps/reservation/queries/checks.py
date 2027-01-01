"""What the assistant asks before it shows the card of a write that books: whom it is for, and whether the book takes it
(``judging``, as the write asks it), so nobody says yes to a reservation the Hub then refuses. No tool and no route."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.customer.queries.reads import find_customer
from apps.reservation.queries.business import current_settings
from apps.reservation.queries.guests import phone_guest, phone_names, typed_phone
from apps.reservation.queries.judging import judge_booking, judge_conversion, judged_change
from apps.reservation.queries.reservations import find_reservation, reservation_label
from apps.reservation.queries.said import choose_table
from apps.reservation.queries.waitlist import entry_label, find_entry
from apps.reservation.schemas.reservations import BookingGuestOut, ReservationIn, ReservationPatchIn
from apps.reservation.schemas.said import FoundOut
from apps.reservation.schemas.waitlist import WaitlistConvertIn


@operation(
    "reservation.reservation.check",
    kind="query",
    permission="reservation.add_reservation",
    input=ReservationIn,
    output=BookingGuestOut,
    ai=INTERNAL,
)
def check_booking(ctx: OperationContext, data: ReservationIn) -> dict:
    """Whom a booking is for — the card chosen, or the one with the phone a staff booking gives alone, refused when
    there is none — once the book takes it."""
    typed = typed_phone(ctx, data.guest_phone)
    said = data.customer_id is not None or data.customer
    card = find_customer(ctx, data.customer_id, data.customer) if said else None
    found = card or (phone_guest(ctx, data.guest_phone) if phone_names(data) else None)
    table = choose_table(data.table_id, data.table, data.zone)
    contact = (typed or (card.phone if card else ""), data.guest_email or (card.email if card else ""))
    judge_booking(ctx, current_settings(), data, contact, table)
    return {"id": found.id if found else None}


@operation(
    "reservation.reservation.check_change",
    kind="query",
    permission="reservation.change_reservation",
    input=ReservationPatchIn,
    output=FoundOut,
    ai=INTERNAL,
)
def check_change(ctx: OperationContext, data: ReservationPatchIn) -> dict:
    """The reservation a change takes, once the book takes the change."""
    reservation = find_reservation(ctx, data)
    judged_change(ctx, current_settings(), data, reservation)
    return {"id": reservation.pk, "label": reservation_label(ctx, reservation)}


@operation(
    "reservation.waitlist.check_convert",
    kind="query",
    permission="reservation.change_waitlistentry",
    input=WaitlistConvertIn,
    output=FoundOut,
    ai=INTERNAL,
)
def check_convert(ctx: OperationContext, data: WaitlistConvertIn) -> dict:
    """The place on the waiting list that becomes a reservation, once the book takes it."""
    entry = find_entry(ctx, data.id, data.guest, data.day)
    judge_conversion(ctx, current_settings(), entry, overbook=data.overbook)
    return {"id": entry.pk, "label": entry_label(ctx, entry)}
