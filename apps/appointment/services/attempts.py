"""A repeating appointment or a blocked time sent again by the same attempt (APPOINTMENT-F12, F16): the answer of the
first was lost on its way, and the retry gets what the first made instead of making it twice. A series deleted since is
not made a second time."""

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict, NotFound

from apps.appointment.models.blocked_times import BlockedTime
from apps.appointment.models.series import Recurring
from apps.appointment.queries.series import RECURRING_NOT_FOUND
from base.attempt_key import AttemptIn
from base.attempts import done_before

SERIES_REUSED = _(
    "The repeating appointment for %(name)s was already created, as it was before your latest changes. Find it in "
    "Repeating: creating it again creates another one."
)
BLOCK_REUSED = _(
    "The block %(title)s was already made, as it was before your latest changes. Find it in the agenda: blocking the "
    "time again makes another block."
)


def series_before(data: AttemptIn) -> Recurring | None:
    """The series this very attempt created. Asked with the customer's card locked (``_locked_card``), so that the same
    attempt sent at the same time has finished."""

    def reused(series: Recurring) -> Conflict:
        return Conflict(str(SERIES_REUSED) % {"name": series.customer_name}, code="appointment.attempt_key_reused")

    series = done_before(data, lambda key: Recurring.objects.filter(attempt_key=key).first(), reused)
    if series is not None and series.deleted_at is not None:
        raise NotFound(str(RECURRING_NOT_FOUND), code="appointment.recurring_not_found")
    return series


def block_before(data: AttemptIn) -> BlockedTime | None:
    """The block this very attempt made: when it repeats, its first date, which keeps the attempt."""

    def reused(block: BlockedTime) -> Conflict:
        return Conflict(str(BLOCK_REUSED) % {"title": block.title}, code="appointment.attempt_key_reused")

    return done_before(data, lambda key: BlockedTime.objects.filter(attempt_key=key).first(), reused)
