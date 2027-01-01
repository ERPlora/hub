"""A booking by its personal link, as the customer sees it, and until when she may cancel it."""

import datetime as dt

from live.context import OperationContext
from live.errors import NotFound
from live.operations import operation

from apps.appointment.models.appointments import Appointment
from apps.appointment.queries.business import current_settings as current_rules, now
from apps.online_booking.models import Booking
from apps.online_booking.schemas.public import PublicBookingOut, TokenIn
from apps.online_booking.service_price import booked_line
from apps.service.queries.settings import current_settings as service_settings
from base.business import business_zone, zone_name
from base.consumer_prices import consumer_prices

from .bookings import BOOKING_NOT_FOUND, S
from .settings import current_settings
from .visitors import PUBLIC, hash_token


def find_by_token(token: str) -> Booking:
    """The live booking whose link is ``token`` (404 ``online_booking.booking_not_found`` otherwise)."""
    found = (
        Booking.objects.select_related("appointment")
        .filter(token_hash=hash_token(token), appointment__deleted_at__isnull=True)
        .first()
    )
    if found is None:
        raise NotFound(str(BOOKING_NOT_FOUND), code="online_booking.booking_not_found")
    return found


def cancel_until(appointment: Appointment) -> dt.datetime | None:
    """Until when the customer may cancel it herself (the diary's policy); ``None`` when she may not."""
    rules = current_rules()
    if (
        not rules.allow_customer_cancellation
        or appointment.status not in (S.PENDING, S.CONFIRMED)
        or appointment.sale_id
        or appointment.order_id
    ):
        return None
    return (
        appointment.start - dt.timedelta(hours=rules.cancellation_notice_hours)
    ).astimezone(business_zone())


def booked_services(ctx: OperationContext, appointment: Appointment) -> list[dict]:
    """Its services as the customer is told them, each at the price it was booked at, as she pays it."""
    show_prices, priced = service_settings().show_prices, consumer_prices(ctx)
    lines = appointment.lines.select_related("service__tax_category")
    return [booked_line(line, show_prices, priced) for line in lines]


def public_booking_out(ctx: OperationContext, appointment: Appointment) -> dict:
    zone, own = business_zone(), current_settings()
    until = cancel_until(appointment)
    return PublicBookingOut.owner(ctx) | {
        "number": appointment.number,
        "status": appointment.status,
        "start": appointment.start.astimezone(zone),
        "end": appointment.end.astimezone(zone),
        "timezone": zone_name(),
        "services": booked_services(ctx, appointment),
        "service_names": ", ".join(line.name for line in appointment.lines.all()),
        "staff_name": appointment.staff_name,
        "can_cancel": until is not None and now() <= until,
        "cancel_until": until,
        "cancellation_policy": own.cancellation_policy,
    }


@operation(
    "online_booking.public.booking",
    kind="query",
    permission=PUBLIC,
    input=TokenIn,
    output=PublicBookingOut,
    ai={
        "asks": {
            "en": (
                "what does Leire see on the link of her booking?",
                "can Leire cancel it from her own link?",
            ),
            "es": (
                "¿qué ve Leire con el enlace de su reserva?",
                "¿Leire todavía puede anular desde su enlace?",
            ),
        },
        "description": "The booking behind a customer's personal link, and whether she may still cancel it."
    },
)
def public_booking(ctx: OperationContext, data: TokenIn) -> dict:
    """The booking behind a customer's personal link, as she sees it: its number, status, time, services and
    professional, and until when she may cancel it.

    Each service comes at the price it was booked at. It never names the customer; a link that does not exist or was
    revoked answers 404.
    """
    return public_booking_out(ctx, find_by_token(data.token).appointment)
