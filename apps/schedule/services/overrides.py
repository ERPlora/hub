"""Temporary changes (SCHEDULE-F05, F06, F13): a range of dates closed or with other hours; two never cover the same
day."""

from django.utils import formats
from django.utils.translation import gettext_lazy as _
from live.confirm import Confirm
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload
from live.operations import operation
from live.outbox import record_event

from apps.schedule import assistant_cards, events
from apps.schedule.models import Override, OverrideInterval
from apps.schedule.queries.outputs import override_out
from apps.schedule.queries.references import resolve_override
from apps.schedule.schemas.fields import RANGE_BACKWARDS, DeletedOut
from apps.schedule.schemas.overrides import OverrideIn, OverrideOut, OverridePatchIn, OverrideRefIn

from .writes import _apply_sent, _checked, _locked_settings, _same, _stored, _write_intervals

OVERRIDE_OVERLAPS = _(
    "Those dates overlap the temporary change “%(reason)s” (%(start)s – %(end)s)."
)


def _refuse_overlap(start, end, exclude=None) -> None:
    """409 ``schedule.override_overlaps`` when a temporary change already covers a day of the range."""
    clash = (
        Override.objects.filter(start_date__lte=end, end_date__gte=start)
        .exclude(pk=exclude)
        .order_by("start_date")
        .first()
    )
    if clash is None:
        return
    message = str(OVERRIDE_OVERLAPS) % {
        "reason": clash.reason,
        "start": formats.date_format(clash.start_date, "SHORT_DATE_FORMAT"),
        "end": formats.date_format(clash.end_date, "SHORT_DATE_FORMAT"),
    }
    raise Conflict(
        message, code="schedule.override_overlaps", fields={"start_date": message}
    )


def _override_event(ctx: OperationContext, name: str, row: Override) -> None:
    record_event(
        ctx,
        name,
        {
            "id": str(row.id),
            "start_date": row.start_date.isoformat(),
            "end_date": row.end_date.isoformat(),
        },
    )


@operation(
    "schedule.override.create",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="schedule.add",
    input=OverrideIn,
    output=OverrideOut,
    confirm=Confirm(summary=assistant_cards.override),
)
def create_override(ctx: OperationContext, data: OverrideIn) -> dict:
    """Adds a temporary change of the opening hours for a range of dates (holidays, summer hours, works): closed, or
    the same intervals every day of the range.

    Two temporary changes never cover the same day: an overlap is refused (409 schedule.override_overlaps). A special
    day wins over it on its date. For a single date use schedule.special_day.create.
    """
    _locked_settings()
    _refuse_overlap(data.start_date, data.end_date)
    row = Override.objects.create(
        start_date=data.start_date,
        end_date=data.end_date,
        reason=data.reason,
        is_closed=data.is_closed,
    )
    _write_intervals(OverrideInterval, {"override": row}, data.intervals)
    _override_event(ctx, events.OVERRIDE_CREATED, row)
    return override_out(row)


@operation(
    "schedule.override.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="schedule.change",
    input=OverridePatchIn,
    output=OverrideOut,
    confirm=Confirm(check="schedule.override.find"),
)
def update_override(ctx: OperationContext, data: OverridePatchIn) -> dict:
    """Corrects a temporary change, named by id, by reason or by a date it covers: its dates, reason, closed or hours.

    Only what is sent changes; sent intervals replace them all and open a closed change. New dates may not end before
    they start nor overlap another change (409 schedule.override_overlaps).
    """
    _locked_settings()
    row = resolve_override(data.id, data.override, lock=True)
    sent = data.model_dump(exclude_unset=True, exclude={"id", "override", "intervals"})
    before = _stored(row)
    fields_changed = _apply_sent(row, sent)
    if row.end_date < row.start_date:
        raise InvalidPayload(
            str(RANGE_BACKWARDS), fields={"end_date": str(RANGE_BACKWARDS)}
        )
    intervals = data.intervals if data.intervals is not None else before
    if data.intervals is not None and row.is_closed and "is_closed" not in sent:
        row.is_closed = False
        fields_changed = True
    after = _checked(row.is_closed, intervals)
    if fields_changed:
        _refuse_overlap(row.start_date, row.end_date, exclude=row.pk)
        row.save()
    if not _same(before, after):
        _write_intervals(OverrideInterval, {"override": row}, after)
    if fields_changed or not _same(before, after):
        _override_event(ctx, events.OVERRIDE_UPDATED, row)
    return override_out(row)


@operation(
    "schedule.override.delete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="schedule.delete",
    input=OverrideRefIn,
    output=DeletedOut,
    confirm=Confirm(risk="high", check="schedule.override.find"),
)
def delete_override(ctx: OperationContext, data: OverrideRefIn) -> dict:
    """Deletes a temporary change, named by id, by reason or by a date it covers, with its hours; the usual week rules
    those dates again.

    Cannot be undone. A reason that fits several asks which one (409 schedule.ambiguous_reference).
    """
    row = resolve_override(data.id, data.override, lock=True)
    deleted = row.id
    row.delete()
    record_event(ctx, events.OVERRIDE_DELETED, {"id": str(deleted)})
    return {"id": deleted}
