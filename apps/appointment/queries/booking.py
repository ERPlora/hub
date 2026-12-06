"""What a booking is made of: its services, who may do them and the lines it freezes."""

from collections.abc import Iterable

from django.db.models import QuerySet
from django.utils.translation import gettext_lazy as _
from live.errors import Conflict, NotFound

from apps.appointment import engine
from apps.appointment.schemas.references import ServiceRefIn
from apps.service.models.catalog import Assignment, Service
from apps.service.queries import catalog
from apps.staff.models import Member

from .lanes import takes_bookings

#: How many professionals the free times of «anybody who does it» look at.
MAX_PROFESSIONALS = 30

SERVICE_NOT_BOOKABLE = _("“%(name)s” cannot be booked: it is archived or not bookable.")
STAFF_NOT_BOOKABLE = _("%(name)s cannot take appointments: inactive or not bookable.")
STAFF_NOT_ELIGIBLE = _("%(name)s does not perform “%(service)s”.")


def resolve_services(refs: list[ServiceRefIn]) -> list[Service]:
    """The services named, in order: each offered and bookable (409 ``appointment.service_not_bookable``)."""
    services = []
    for ref in refs:
        try:
            service = catalog.find_service(ref.service_id, ref.service)
        except NotFound:
            if ref.service_id is not None:
                raise
            # Named, it may be an archived one: say so, not «does not exist».
            service = catalog.find_service(None, ref.service, archived=True)
        if not (service.is_active and service.is_bookable):
            raise Conflict(
                str(SERVICE_NOT_BOOKABLE) % {"name": service.name},
                code="appointment.service_not_bookable",
            )
        services.append(service)
    return services


def _assignments(services: list[Service]) -> QuerySet[Assignment]:
    return Assignment.objects.filter(
        service__in=services,
        is_active=True,
        member__status=Member.Status.ACTIVE,
        member__is_bookable=True,
    )


def bookable_members(services: list[Service]) -> list[Member]:
    """Whoever may do every service: its assigned professionals, or the bookable team when nobody is."""
    team = Member.objects.filter(status=Member.Status.ACTIVE, is_bookable=True)
    assigned = _assignments(services)
    for service in services:
        ids = [a.member_id for a in assigned if a.service_id == service.id]
        if ids:
            team = team.filter(pk__in=ids)
    return list(team.order_by("first_name", "last_name", "id")[:MAX_PROFESSIONALS])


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


def _of(line, name: str):
    """A value of a line as ``lines_for`` gives it, or of an appointment's own (an ``AppointmentService``)."""
    return line[name] if isinstance(line, dict) else getattr(line, name)


def keeps_of(lines: Iterable) -> engine.Keeps:
    """What a booking of ``lines`` keeps its professional for besides its span: the largest margin of its services, once,
    and the processing time of each one in turn (``engine.processing``)."""
    lines = list(lines)
    return engine.Keeps(
        margin=margin_of(_of(line, "service") for line in lines),
        processing=engine.processing(
            (_of(line, "duration_minutes"), _of(line, "processing_minutes"), _of(line, "finishing_minutes"))
            for line in lines
        ),
    )


def _phases(service: Service, minutes: int) -> tuple[int, int]:
    """The service's processing and finishing minutes while ``minutes`` leaves a minute of application; else none."""
    if service.processing_minutes + service.finishing_minutes < minutes:
        return service.processing_minutes, service.finishing_minutes
    return 0, 0


def lines_for(member: Member | None, services: list[Service]) -> list[dict]:
    """Each service as the booking freezes it: its name, the professional's own price and length if set, and its
    processing time inside that length."""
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
        minutes = (
            assignment.custom_duration
            if assignment and assignment.custom_duration is not None
            else service.duration_minutes
        )
        processing, finishing = _phases(service, minutes)
        out.append(
            {
                "service": service,
                "name": service.name,
                "price": assignment.custom_price
                if assignment and assignment.custom_price is not None
                else service.price,
                "duration_minutes": minutes,
                "processing_minutes": processing,
                "finishing_minutes": finishing,
                "position": position,
            }
        )
    return out
