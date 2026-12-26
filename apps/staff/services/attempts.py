"""A staff member or a schedule added again by the same attempt (STAFF-F01, STAFF-F13): the answer of the first was lost
on its way, and the retry gets the record the first made instead of making it twice."""

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict, NotFound

from apps.staff.models import Member, Schedule
from apps.staff.queries.reads import MEMBER_NOT_FOUND
from base.attempt_key import AttemptIn
from base.attempts import done_before

MEMBER_REUSED = _(
    "%(name)s was already added, as they were before your latest changes. Find them in Staff: saving again adds "
    "another person."
)
SCHEDULE_REUSED = _(
    "The schedule %(name)s was already created, as it was before your latest changes: creating it again creates another "
    "one."
)
REUSED = "staff.attempt_key_reused"


def member_before(data: AttemptIn) -> Member | None:
    def reused(member: Member) -> Conflict:
        return Conflict(str(MEMBER_REUSED) % {"name": member.full_name}, code=REUSED)

    member = done_before(data, lambda key: Member.objects.filter(attempt_key=key).first(), reused)
    if member is not None and member.status == Member.Status.TERMINATED:  # they left since: not added a second time
        raise NotFound(str(MEMBER_NOT_FOUND))
    return member


def schedule_before(data: AttemptIn) -> Schedule | None:
    """Asked with the person's record locked, so that the same attempt sent at the same time has finished."""

    def reused(schedule: Schedule) -> Conflict:
        return Conflict(str(SCHEDULE_REUSED) % {"name": schedule.name}, code=REUSED)

    return done_before(data, lambda key: Schedule.objects.filter(attempt_key=key).first(), reused)
