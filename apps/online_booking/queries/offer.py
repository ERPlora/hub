"""What a customer may pick on the public page: the services booked online, who does them and their free times; and the
same choice checked when she books."""

from django.db.models import F, QuerySet
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload
from live.operations import get, operation

from apps.appointment.queries.booking import bookable_members, check_member, who_does
from apps.appointment.schemas.availability import SlotsIn
from apps.online_booking.models import Settings
from apps.online_booking.schemas.public import (
    PublicServicePage,
    PublicServicesIn,
    PublicSlotsIn,
    PublicSlotsOut,
    ShownTermsIn,
)
from apps.online_booking.service_price import shown_terms
from apps.service.models.catalog import Service
from apps.service.queries.settings import current_settings as service_settings
from apps.staff.models import Member
from apps.staff.queries.reads import resolve_member
from base.consumer_prices import consumer_prices
from base.text_search import contains_text

from .settings import page_settings
from .visitors import PUBLIC, delegated

SERVICE_NOT_ONLINE = _("“%(name)s” cannot be booked online.")
UNKNOWN_SERVICE_NOT_ONLINE = _("That service cannot be booked online.")
STAFF_CHOICE_DISABLED = _(
    "This business assigns the professional itself: book without choosing one."
)


def online_services() -> QuerySet[Service]:
    """The services a customer may book online: offered, bookable in the diary and marked for online booking."""
    return Service.objects.filter(
        is_active=True, is_bookable=True, allow_online_booking=True
    ).select_related("category", "tax_category")


def services_to_book(ids) -> list[Service]:
    """The services ``ids`` names, in order, each bookable online (409 ``online_booking.service_not_online``)."""
    found = {service.id: service for service in Service.objects.filter(pk__in=ids)}
    bookable = set(online_services().filter(pk__in=ids).values_list("id", flat=True))
    out = []
    for service_id in ids:
        service = found.get(service_id)
        if service is None or service_id not in bookable:
            message = (
                str(SERVICE_NOT_ONLINE) % {"name": service.name}
                if service
                else str(UNKNOWN_SERVICE_NOT_ONLINE)
            )
            raise Conflict(message, code="online_booking.service_not_online")
        out.append(service)
    return out


def chosen_member(own: Settings, staff_id, services: list[Service]) -> Member | None:
    """The professional the customer chose (who must take bookings and do every service), or nobody."""
    if staff_id is None:
        return None
    if not own.allow_staff_selection:
        message = str(STAFF_CHOICE_DISABLED)
        raise InvalidPayload(
            message,
            code="online_booking.staff_choice_disabled",
            fields={"staff_id": message},
        )
    member = resolve_member(staff_id, None)
    check_member(member, services)
    return member


def terms_as_shown(ctx: OperationContext, services: list[Service], member: Member | None) -> list[dict]:
    """What each of ``services`` costs, how it is priced and how long it lasts, as ``online_booking.public.services``
    lists it today: with ``member``'s own terms when she was chosen, else with no preference."""
    doing, shown, priced = who_does(services), service_settings(), consumer_prices(ctx)
    out = []
    for service in services:
        terms = shown_terms(service, doing[service.id], shown, priced)
        own = next((person for person in terms["professionals"] if member and person["id"] == member.id), terms)
        out.append({key: own[key] for key in ShownTermsIn.model_fields})
    return out


@operation(
    "online_booking.public.services",
    kind="query",
    permission=PUBLIC,
    input=PublicServicesIn,
    output=PublicServicePage,
    ai={
        "asks": {
            "en": (
                "which services can customers book by themselves?",
                "what can someone pick when booking through my link, and at what price?",
            ),
            "es": (
                "¿qué servicios se pueden reservar desde internet?",
                "¿qué tratamientos ofrece la web de reservas y cuánto valen?",
            ),
        },
        "description": "The services the public booking page offers, with price and duration when shown."
    },
)
def public_services(ctx: OperationContext, params: PublicServicesIn) -> dict:
    """The services the public booking page offers, by category, with what the customer pays and how long each lasts
    when the business shows it.

    Only the active services, bookable in the diary and marked for online booking. With the choice of professional on,
    each one lists who does it with their own price and length. The search goes by the service's or its category's
    name; a service's free times are online_booking.public.slots.
    """
    own = page_settings()
    shown = service_settings()
    priced = consumer_prices(ctx)
    rows = online_services()
    if params.search:
        rows = rows.filter(contains_text(params.search, "name", "category__name"))
    rows = rows.order_by(
        F("category__sort_order").asc(nulls_last=True),
        "category__name",
        "sort_order",
        "name",
        "id",
    )

    offered = list(rows[params.offset : params.offset + params.limit])
    doing = who_does(offered)

    def out(service: Service) -> dict:
        terms = shown_terms(service, doing[service.id], shown, priced)
        if not own.allow_staff_selection:
            terms["professionals"] = []
        return {
            "id": service.id,
            "name": service.name,
            "description": service.short_description or service.description,
            "category": service.category.name if service.category else "",
            **terms,
        }

    return {
        "rows": [out(service) for service in offered],
        "total": rows.count(),
        "limit": params.limit,
        "offset": params.offset,
    }


@operation(
    "online_booking.public.slots",
    kind="query",
    permission=PUBLIC,
    input=PublicSlotsIn,
    output=PublicSlotsOut,
    ai={
        "asks": {
            "en": (
                "which free times can customers pick by themselves on Saturday?",
                "when could anyone book a manicure through my link this week?",
            ),
            "es": (
                "¿qué huecos libres ve cualquiera que reserve por la web el sábado?",
                "¿a qué horas puede coger cualquiera una manicura por internet el jueves?",
            ),
        },
        "description": "The free times of a day for the services chosen on the public booking page."
    },
)
def public_slots(ctx: OperationContext, data: PublicSlotsIn) -> dict:
    """The free times of one business day for the services chosen on the public booking page, with the professional
    chosen or with anybody who does them all.

    The services' ids come from online_booking.public.services; each time says who is free then when the customer may
    choose, and is booked with online_booking.public.book.
    """
    own = page_settings()
    services = services_to_book(data.service_ids)
    member = chosen_member(own, data.staff_id, services)
    slots = get("appointment.availability.slots")
    answer = slots(
        delegated(ctx),
        SlotsIn(
            service_ids=[service.id for service in services],
            date=data.date,
            staff_id=member.id if member else None,
            for_customer=True,
        ),
    )
    names = {
        person.id: person.full_name
        for person in ([member] if member else bookable_members(services))
    }
    return {
        "date": answer.date,
        "timezone": answer.timezone,
        "duration_minutes": answer.duration_minutes,
        "slots": [
            {
                "start": slot.start,
                "end": slot.end,
                "professionals": [
                    {"id": staff_id, "name": names[staff_id]}
                    for staff_id in slot.staff_ids
                    if staff_id in names
                ]
                if own.allow_staff_selection
                else [],
            }
            for slot in answer.slots
        ],
    }
