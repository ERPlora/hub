"""The inbox (F02–F06): confirming, completing, a no-show, cancelling and deleting a booking, done by the diary."""

from live.confirm import Confirm
from live.context import OperationContext
from live.operations import get, operation

from apps.appointment.models.appointments import Appointment
from apps.online_booking.queries.bookings import find_booking, load_detail
from apps.online_booking.queries.said import CHANGE, CONFIRM, DELETE
from apps.online_booking.schemas.bookings import FOUND, BookingOut, BookingRefIn, CancelIn, DeletedOut


def _diary(ctx: OperationContext, name: str, appointment: Appointment, **extra):
    """Runs the diary's operation ``name`` on ``appointment`` with ``ctx`` (its rules and its permission)."""
    op = get(name)
    return op(ctx, op.input.model_validate({"id": str(appointment.id), **extra}))


@operation(
    "online_booking.booking.confirm",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=CONFIRM,
    input=BookingRefIn,
    output=BookingOut,
    expose_api=True,
    confirm=Confirm(check=FOUND),
)
def confirm_booking(ctx: OperationContext, data: BookingRefIn) -> dict:
    """Confirms a pending online booking, named by its id, its number or the customer and the day: its appointment in
    the diary becomes confirmed.

    The diary confirms it with its own rules and the caller's permission on Appointments too; one no longer pending is
    refused.
    """
    booking = find_booking(ctx, data)
    _diary(ctx, "appointment.appointment.confirm", booking)
    return load_detail(booking.id)


@operation(
    "online_booking.booking.complete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=CHANGE,
    input=BookingRefIn,
    output=BookingOut,
    expose_api=True,
    confirm=Confirm(check=FOUND),
)
def complete_booking(ctx: OperationContext, data: BookingRefIn) -> dict:
    """Marks a confirmed or in-progress online booking as completed, named by its id, its number or the customer and the
    day. It does not charge it: charging is done in the till.
    """
    booking = find_booking(ctx, data)
    _diary(ctx, "appointment.appointment.complete", booking)
    return load_detail(booking.id)


@operation(
    "online_booking.booking.no_show",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=CHANGE,
    input=BookingRefIn,
    output=BookingOut,
    expose_api=True,
    confirm=Confirm(risk="high", check=FOUND),
)
def no_show_booking(ctx: OperationContext, data: BookingRefIn) -> dict:
    """Records that the customer of a pending or confirmed online booking did not turn up, once its time has passed, and
    frees its time.

    It is named by its id, its number or the customer and the day; before its time, or in another status, it is refused.
    """
    booking = find_booking(ctx, data)
    _diary(ctx, "appointment.appointment.mark_no_show", booking)
    return load_detail(booking.id)


@operation(
    "online_booking.booking.cancel",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=CHANGE,
    input=CancelIn,
    output=BookingOut,
    expose_api=True,
    confirm=Confirm(risk="high", check=FOUND),
)
def cancel_booking(ctx: OperationContext, data: CancelIn) -> dict:
    """Cancels (or declines) an online booking not yet charged, with an optional reason: its time becomes free again and
    it stays in the diary as cancelled.

    It is named by its id, its number or the customer and the day. Unlike online_booking.booking.delete, its history
    keeps who cancelled it and why.
    """
    booking = find_booking(ctx, data)
    _diary(ctx, "appointment.appointment.cancel", booking, reason=data.reason)
    return load_detail(booking.id)


@operation(
    "online_booking.booking.delete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=DELETE,
    input=BookingRefIn,
    output=DeletedOut,
    expose_api=True,
    confirm=Confirm(risk="high", check=FOUND),
)
def delete_booking(ctx: OperationContext, data: BookingRefIn) -> dict:
    """Deletes an online booking from the inbox and the diary (archived, not destroyed), named by its id, its number or
    the customer and the day.

    One in progress, completed or charged is refused. Cancelling it (online_booking.booking.cancel) keeps its history
    and is usually what is wanted.
    """
    booking = find_booking(ctx, data)
    _diary(ctx, "appointment.appointment.delete", booking)
    return {"id": booking.id, "deleted": True}
