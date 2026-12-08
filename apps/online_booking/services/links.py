"""The customer changes her booking from its link: she cancels it (F11) or moves it to another free time (F14),
as herself, under the business's policy."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import get, operation

from apps.appointment.models.appointments import Appointment
from apps.appointment.queries.business import now
from apps.appointment.schemas import changes as diary_changes
from apps.online_booking.queries.links import cancel_until, find_by_token, public_booking_out
from apps.online_booking.queries.visitors import PUBLIC, delegated
from apps.online_booking.schemas.public import PublicBookingOut, PublicCancelIn, PublicRescheduleIn

CANNOT_RESCHEDULE = _("This booking can no longer be moved from its link: the time to change it has passed.")


@operation(
    "online_booking.public.cancel",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=PUBLIC,
    input=PublicCancelIn,
    output=PublicBookingOut,
    ai={
        "asks": {
            "en": (
                "cancel through Leire's own link on her behalf",
                "with the customer's link, call off her booking for her",
            ),
            "es": (
                "anula lo que Leire reservó en la web, con su enlace y por ella",
                "con el enlace de Leire, anúlale lo del jueves por ella",
            ),
        },
        "description": "Cancel the booking behind a customer's personal link, as the customer: the business's "
        "cancellation policy applies.",
        "risk": "high",
    },
)
def public_cancel(ctx: OperationContext, data: PublicCancelIn) -> dict:
    appointment = find_by_token(data.token).appointment
    cancel = get("appointment.appointment.cancel")
    cancel(
        delegated(ctx),
        diary_changes.CancelIn(
            id=appointment.id,
            on_behalf_of_customer=True,
            customer_id=appointment.customer_id,
            reason=data.reason,
        ),
    )
    return public_booking_out(
        ctx, Appointment.objects.prefetch_related("lines").get(pk=appointment.pk)
    )


@operation(
    "online_booking.public.reschedule",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=PUBLIC,
    input=PublicRescheduleIn,
    output=PublicBookingOut,
    ai={
        "asks": {
            "en": (
                "move Leire's booking to Thursday at 11 through her own link",
                "with the customer's link, change her booking to tomorrow at 10 for her",
            ),
            "es": (
                "pasa la reserva de Leire al jueves a las 11:00 con su enlace",
                "con el enlace de Leire, cambia su reserva a mañana a las 10:00 por ella",
            ),
        },
        "description": "Move the booking behind a customer's personal link to another free time, as the customer: the "
        "same window as cancelling applies, and the diary judges the new time as it judges any move.",
        "risk": "high",
    },
)
def public_reschedule(ctx: OperationContext, data: PublicRescheduleIn) -> dict:
    appointment = find_by_token(data.token).appointment
    until = cancel_until(appointment)
    if until is None or now() > until:
        raise Conflict(str(CANNOT_RESCHEDULE), code="online_booking.cannot_reschedule")
    reschedule = get("appointment.appointment.reschedule")
    reschedule(
        delegated(ctx),
        diary_changes.RescheduleIn(
            id=appointment.id,
            on_behalf_of_customer=True,
            customer_id=appointment.customer_id,
            start=data.start,
        ),
    )
    return public_booking_out(
        ctx, Appointment.objects.prefetch_related("lines").get(pk=appointment.pk)
    )
