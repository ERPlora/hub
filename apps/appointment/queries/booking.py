"""What a booking is made of: its services, who may do them and the lines it freezes."""

from collections.abc import Collection, Iterable
from uuid import UUID

from django.db.models import QuerySet
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound

from apps.appointment.schemas.references import ServiceRefIn
from apps.service.models.catalog import Assignment, Service
from apps.service.queries import catalog
from apps.staff.models import Member

from .lanes import takes_bookings
from .reads import appointments

#: How many professionals the free times of «anybody who does it» look at.
MAX_PROFESSIONALS = 30

SERVICE_NOT_BOOKABLE = _("“%(name)s” cannot be booked: it is archived or not bookable.")
STAFF_NOT_BOOKABLE = _("%(name)s cannot take appointments: inactive or not bookable.")
STAFF_NOT_ELIGIBLE = _("%(name)s does not perform “%(service)s”.")


def resolve_services(refs: list[ServiceRefIn], kept: Collection[UUID] = ()) -> list[Service]:
    """The services named, in order: each offered and bookable (``bookable_service``)."""
    return [bookable_service(ref, kept) for ref in refs]


def kept_services(ctx: OperationContext, appointment_id: UUID | None) -> set[UUID]:
    """The services an appointment being moved already has: it keeps them even once archived."""
    if appointment_id is None:
        return set()
    ids = appointments(ctx).filter(pk=appointment_id).values_list("lines__service_id", flat=True)
    return {service_id for service_id in ids if service_id is not None}


def bookable_service(ref: ServiceRefIn, kept: Collection[UUID] = ()) -> Service:
    """The service named by its id or its name, offered and bookable (409 ``appointment.service_not_bookable``),
    unless it is one of ``kept``."""
    try:
        service = catalog.find_service(ref.service_id, ref.service)
    except NotFound:
        if ref.service_id is not None:
            raise
        # Named, it may be an archived one: say so, not «does not exist».
        service = catalog.find_service(None, ref.service, archived=True)
    if service.id not in kept and not (service.is_active and service.is_bookable):
        raise Conflict(
            str(SERVICE_NOT_BOOKABLE) % {"name": service.name},
            code="appointment.service_not_bookable",
        )
    return service


def _assignments(services: list[Service]) -> QuerySet[Assignment]:
    return Assignment.objects.filter(
        service__in=services,
        is_active=True,
        member__status=Member.Status.ACTIVE,
        member__is_bookable=True,
    )


def bookable_members(services: list[Service]) -> list[Member]:
    """Whoever may do every service: its assigned professionals, or the bookable team when nobody is."""
    return _doing(services, list(_assignments(services)), _team())


def who_does(services: list[Service]) -> dict[UUID, list[tuple[Member, Assignment | None]]]:
    """Whoever may do each of ``services`` (``bookable_members`` of it alone), by its id, with the assignment that keeps
    their own price and length, if any. The team and the assignments are read once, however many services there are."""
    team, assigned = _team(), {service.id: [] for service in services}
    for assignment in _assignments(services):
        assigned[assignment.service_id].append(assignment)
    out = {}
    for service in services:
        own = {a.member_id: a for a in assigned[service.id]}
        out[service.id] = [(m, own.get(m.id)) for m in _doing([service], assigned[service.id], team)]
    return out


def _team() -> list[Member]:
    team = Member.objects.filter(status=Member.Status.ACTIVE, is_bookable=True)
    return list(team.order_by("first_name", "last_name", "id"))


def _doing(services: list[Service], assigned: list[Assignment], team: list[Member]) -> list[Member]:
    for service in services:
        ids = {a.member_id for a in assigned if a.service_id == service.id}
        if ids:
            team = [member for member in team if member.id in ids]
    return team[:MAX_PROFESSIONALS]


def check_member(member: Member, services: list[Service]) -> None:
    """``member`` takes bookings and may do every service (409 otherwise)."""
    if not takes_bookings(member):
        raise Conflict(
            str(STAFF_NOT_BOOKABLE) % {"name": member.full_name},
            code="appointment.staff_not_bookable",
        )
    assigned = list(_assignments(services))
    for service in services:
        ids = {a.member_id for a in assigned if a.service_id == service.id}
        if ids and member.id not in ids:
            raise Conflict(
                str(STAFF_NOT_ELIGIBLE)
                % {"name": member.full_name, "service": service.name},
                code="appointment.staff_not_eligible",
            )


def margin_of(services: Iterable[Service]) -> int:
    """The minutes a booking of ``services`` keeps its professional after it: the largest margin of its services, once."""
    return max((service.buffer_after for service in services), default=0)


def booked_price(service: Service, assignment: Assignment | None) -> int:
    """What a booking of ``service`` is charged: nothing for a free one, as the customer is told, whatever price it
    or the professional still keeps; else the professional's own price if set, or the service's."""
    if service.pricing_type == Service.PricingType.FREE:
        return 0
    if assignment and assignment.custom_price is not None:
        return assignment.custom_price
    return service.price


def booked_minutes(service: Service, assignment: Assignment | None) -> int:
    """How long a booking of ``service`` takes: the professional's own length if set, or the service's."""
    if assignment and assignment.custom_duration is not None:
        return assignment.custom_duration
    return service.duration_minutes


def unchosen_terms(service: Service, people: list[tuple[Member, Assignment | None]]) -> tuple[int, str, int]:
    """What ``service`` costs, how it is priced and how long it takes booked with no professional chosen, when any of
    ``people`` (``who_does``) may do it: a price that depends on who does it is «from» the lowest, and a length they
    do not all take is the service's."""
    prices = [booked_price(service, own) for _, own in people] or [booked_price(service, None)]
    lengths = {booked_minutes(service, own) for _, own in people}
    pricing = service.pricing_type if len(set(prices)) == 1 else Service.PricingType.FROM
    return min(prices), pricing, lengths.pop() if len(lengths) == 1 else service.duration_minutes


def lines_for(member: Member | None, services: list[Service]) -> list[dict]:
    """Each service as the booking freezes it: its name, its price (``booked_price``) and its length
    (``booked_minutes``)."""
    own = (
        {
            a.service_id: a
            for a in Assignment.objects.filter(
                member=member, service__in=services, is_active=True
            )
        }
        if member
        else {}
    )
    out = []
    for position, service in enumerate(services):
        assignment = own.get(service.id)
        out.append(
            {
                "service": service,
                "name": service.name,
                "price": booked_price(service, assignment),
                "duration_minutes": booked_minutes(service, assignment),
                "position": position,
            }
        )
    return out
