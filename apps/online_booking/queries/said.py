"""The booking a write of the inbox takes by the words a person said, its number or its customer and day, found as that
write finds it (BASE-F97): the assistant's card names the one found as the diary names it, and the write checks it with
this same read before its card, so words several bookings fit, or none, draw no card and the model asks which one. No
tool and no route: it asks for the permission of the writes it checks, no other."""

from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.permissions import refusal

from apps.appointment.queries.reads import appointment_label, start_labels
from apps.online_booking.queries.bookings import find_booking
from apps.online_booking.schemas.bookings import BookingFoundOut, BookingRefIn

CONFIRM = "online_booking.confirm_booking"
CHANGE = "online_booking.change_booking"
DELETE = "online_booking.delete_booking"
#: What the writes the read checks ask for: confirming; completing, a no-show and cancelling; deleting.
WRITES = (CONFIRM, CHANGE, DELETE)


@operation(
    "online_booking.booking.find",
    kind="query",
    permission=None,  # any of WRITES, checked below: no more than the writes it checks ask for
    input=BookingRefIn,
    output=BookingFoundOut,
    ai=INTERNAL,
)
def find_said_booking(ctx: OperationContext, data: BookingRefIn) -> dict:
    """The booking confirmed, completed, marked a no-show, cancelled or deleted."""
    if not any(ctx.has(permission) for permission in WRITES):
        raise refusal(CONFIRM)
    booking = find_booking(ctx, data)
    return {"id": booking.id, "label": appointment_label(booking, start_labels(ctx, booking.start))}
