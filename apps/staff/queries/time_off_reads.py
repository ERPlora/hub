"""The time off of the live records, as its lists, the figures of the directory and the writes find it."""

import datetime as dt
from uuid import UUID

from django.db.models import Q, QuerySet, Value
from django.db.models.functions import Concat
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, PermissionDenied

from apps.staff.models import Member, TimeOff
from base.queries.people import team_name_at, with_shown_names

from .reads import TERMINATED, actor_user_id

TIME_OFF_NOT_FOUND = _("That time-off request does not exist in this business.")
INVALID_TRANSITION = _(
    "That time-off request cannot change to that status from its current one."
)
OWN_PENDING_ONLY = _("You can only cancel your own pending requests.")
APPROVED_OVERLAP = _("That staff member already has approved time off in those dates.")

MANAGE_TIME_OFF = "staff.manage_time_off"
#: What each move of a request may start from (Factorial, Personio, BambooHR, Deputy).
MOVES_FROM = {
    "approve": frozenset({TimeOff.Status.PENDING}),
    "reject": frozenset({TimeOff.Status.PENDING}),
    "cancel": frozenset({TimeOff.Status.PENDING, TimeOff.Status.APPROVED}),
}

#: The time off that blocks a new request, and that Deactivate looks at.
LIVE_TIME_OFF = (TimeOff.Status.PENDING, TimeOff.Status.APPROVED)


def live_time_off() -> QuerySet[TimeOff]:
    """Time off of records that are not terminated, with ``member_name``."""
    return TimeOff.objects.exclude(member__status=TERMINATED).annotate(
        member_name=Concat("member__first_name", Value(" "), "member__last_name")
    )


def load_time_off(time_off_id: UUID) -> TimeOff | None:
    """A time off of a live record with its reason and its approver's name (a ``TimeOffDetailOut``)."""
    time_off = _with_approver(live_time_off().filter(pk=time_off_id)).first()
    if time_off is not None:
        _name_approvers([time_off])
    return time_off


def refuse_to_move(time_off: TimeOff, action: str) -> TimeOff:
    """``time_off`` unless ``action`` cannot start from its status."""
    if time_off.status not in MOVES_FROM[action]:
        raise Conflict(str(INVALID_TRANSITION), code="staff.invalid_transition")
    return time_off


def refuse_to_approve(time_off: TimeOff) -> TimeOff:
    """``time_off`` unless the approval refuses it (STAFF-F18): no longer pending, or over another approved absence of
    the same person."""
    refuse_to_move(time_off, "approve")
    hours = (None, None) if time_off.is_full_day else (time_off.start_time, time_off.end_time)
    clashes = overlapping_time_off(
        time_off.member,
        time_off.start_date,
        time_off.end_date,
        *hours,
        statuses=(TimeOff.Status.APPROVED,),
        exclude_id=time_off.id,
    )
    if clashes.exists():
        raise Conflict(str(APPROVED_OVERLAP), code="staff.overlapping_time_off")
    return time_off


def refuse_to_cancel(ctx: OperationContext, time_off: TimeOff) -> TimeOff:
    """``time_off`` unless the cancel refuses it to ``ctx``'s person (STAFF-F19): without managing time off, any
    request but their own pending one, with one answer for someone else's and for theirs no longer pending."""
    if not ctx.has(MANAGE_TIME_OFF):
        user_id = actor_user_id(ctx)
        if user_id is None or time_off.member.user_id != user_id or time_off.status != TimeOff.Status.PENDING:
            raise PermissionDenied(str(OWN_PENDING_ONLY))
    return refuse_to_move(time_off, "cancel")


def overlapping_time_off(  # noqa: PLR0913, PLR0917
    member: Member,
    start_date: dt.date,
    end_date: dt.date,
    start_time: dt.time | None,
    end_time: dt.time | None,
    statuses: tuple[str, ...] = LIVE_TIME_OFF,
    exclude_id: UUID | None = None,
) -> QuerySet[TimeOff]:
    """The member's time off in ``statuses`` that shares a day and, when both are part days, an hour.

    The same hours repeat on every day of a range, so two part days clash only if their hours do.
    """
    clashes = TimeOff.objects.filter(
        member=member,
        status__in=statuses,
        start_date__lte=end_date,
        end_date__gte=start_date,
    )
    if start_time is not None and end_time is not None:
        clashes = clashes.filter(
            Q(is_full_day=True) | Q(start_time__lt=end_time, end_time__gt=start_time)
        )
    if exclude_id is not None:
        clashes = clashes.exclude(pk=exclude_id)
    return clashes


def _away_on(day: dt.date) -> QuerySet[TimeOff]:
    return live_time_off().filter(
        status=TimeOff.Status.APPROVED, start_date__lte=day, end_date__gte=day
    )


def _with_approver(time_off: QuerySet[TimeOff]) -> QuerySet[TimeOff]:
    return with_shown_names(time_off.select_related("approved_by"), "approved_by")


def _name_approvers(rows: list[TimeOff]) -> None:
    for row in rows:
        row.approved_by_name = team_name_at(row, "approved_by") or None
