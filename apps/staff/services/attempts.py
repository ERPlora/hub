"""A staff member added again by the same attempt (STAFF-F01): the answer of the first was lost on its way, and the retry
gets the record the first made instead of putting the person on the team twice."""

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict, NotFound

from apps.staff.models import Member
from apps.staff.queries.reads import MEMBER_NOT_FOUND
from base.attempt_key import AttemptIn
from base.attempts import done_before

MEMBER_REUSED = _(
    "%(name)s was already added, as they were before your latest changes. Find them in Staff: saving again adds "
    "another person."
)


def member_before(data: AttemptIn) -> Member | None:
    def reused(member: Member) -> Conflict:
        return Conflict(str(MEMBER_REUSED) % {"name": member.full_name}, code="staff.attempt_key_reused")

    member = done_before(data, lambda key: Member.objects.filter(attempt_key=key).first(), reused)
    if member is not None and member.status == Member.Status.TERMINATED:  # they left since: not added a second time
        raise NotFound(str(MEMBER_NOT_FOUND))
    return member
