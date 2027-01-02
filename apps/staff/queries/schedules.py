"""The schedules of a staff member, each with its week (STAFF-F13–F15)."""

from uuid import UUID

from django.db.models import QuerySet
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import operation

from apps.staff.models import Schedule
from apps.staff.schemas.fields import ByIdIn
from apps.staff.schemas.schedules import ScheduleListIn, ScheduleDetailOut, SchedulePage

from .reads import TERMINATED, _page, resolve_member

SCHEDULE_NOT_FOUND = _("That schedule does not exist in this business.")


@operation(
    "staff.schedule.list",
    kind="query",
    permission="staff.view",
    input=ScheduleListIn,
    output=SchedulePage,
    expose_api=True,
)
def list_schedules(ctx: OperationContext, params: ScheduleListIn) -> dict:
    """Lists the work schedules of one staff member, named by id or by name, the usual (default) one first, each
    with its working hours and break for every weekday."""
    member = resolve_member(params.member_id, params.member)
    schedules = (
        live_schedules().filter(member=member).order_by("-is_default", "name", "id")
    )
    return _page(schedules, params)


@operation(
    "staff.schedule.detail",
    kind="query",
    permission="staff.view",
    input=ByIdIn,
    output=ScheduleDetailOut,
)
def schedule_detail(ctx: OperationContext, data: ByIdIn) -> Schedule:
    """Returns one work schedule by its id: whose it is, its validity, whether it is active and the usual one, and
    its working hours and break for every weekday.

    A person's schedules are listed by staff.schedule.list."""
    schedule = load_schedule(data.id)
    if schedule is None:
        raise NotFound(str(SCHEDULE_NOT_FOUND))
    schedule.label = f"{schedule.member.full_name} · {schedule.name}"
    return schedule


def live_schedules() -> QuerySet[Schedule]:
    return Schedule.objects.exclude(member__status=TERMINATED).prefetch_related("days")


def load_schedule(schedule_id: UUID) -> Schedule | None:
    return live_schedules().filter(pk=schedule_id).first()
