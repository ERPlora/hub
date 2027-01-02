"""What the system runs: the review of forgotten days and closing the open day of a terminated person."""

from django.utils import timezone
from live.context import OperationContext
from live.operations import operation

from apps.attendance.models import Record
from apps.attendance.queries.corrections import TERMINATED_REASON_SOURCE
from apps.attendance.queries.days import load_record
from apps.attendance.queries.reads import saved_settings, settings_values
from apps.attendance.schemas import ClosedOut, EmptyIn, ReviewOut, TerminatedIn
from apps.staff.models import Member

from .corrections import _correct
from .days import TICK, _end_break, _flag_stale, _open_day


@operation(
    "attendance.record.review_stale",
    kind="command",
    permission="attendance.correct",
    input=EmptyIn,
    output=ReviewOut,
)
def review_stale(ctx: OperationContext, data: EmptyIn) -> dict:
    """Flags for review every working day still open after the hours of the settings (a forgotten clock-out). It never
    invents a clock-out. The scheduled task runs it at the first quarter of an hour after a day is forgotten
    (attendance.record.next_review)."""
    hours = settings_values(saved_settings())["auto_close_after_hours"]
    flagged = _flag_stale(ctx, Record.objects.all(), hours, timezone.now())
    return {"flagged": len(flagged), "record_ids": flagged}


@operation(
    "attendance.record.close_for_terminated",
    kind="command",
    permission="attendance.correct",
    input=TerminatedIn,
    output=ClosedOut,
)
def close_for_terminated(ctx: OperationContext, data: TerminatedIn) -> dict:
    # Only a terminated record: a stray or replayed call for anyone else changes nothing.
    """Closes, at this moment and with a correction of the system, the open working day of a staff member who was
    terminated in Staff (its reaction to staff.member.terminated)."""
    member = (
        Member.objects.select_for_update(no_key=True)
        .filter(pk=data.id, status=Member.Status.TERMINATED)
        .first()
    )
    record = _open_day(member) if member is not None else None
    if record is None:
        return {"record": None}
    record = Record.objects.select_for_update().get(pk=record.pk)
    now = timezone.now()
    out = now if now > record.clock_in_at else record.clock_in_at + TICK
    _end_break(ctx, record, out)
    _correct(ctx, record, record.clock_in_at, out, TERMINATED_REASON_SOURCE)
    return {"record": load_record(record.id, now)}
