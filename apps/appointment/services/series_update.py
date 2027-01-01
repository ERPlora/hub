"""Changing a repeating appointment from one of its dates on (APPOINTMENT-F14): this one and all that follow."""

import datetime as dt
from collections import Counter

from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload, PermissionDenied
from live.operations import operation
from live.outbox import record_event

from apps.appointment import assistant_cards
from apps.appointment import engine, events
from apps.appointment.models.appointments import Appointment
from apps.appointment.models.series import Recurring, RecurringService
from apps.appointment.queries.access import CHANGE_OWN, may_change
from apps.appointment.queries.agenda import verdict_message
from apps.appointment.queries.booking import check_member, lines_for, resolve_services
from apps.appointment.queries.business import now
from apps.appointment.queries.series import (
    Reach,
    appointments_from,
    find_series,
    load_series,
    reach_of,
)
from apps.appointment.queries.series_state import pattern_of
from apps.appointment.schemas.fields import END_BEFORE_START
from apps.appointment.schemas.series import RecurringUpdatedOut, RecurringUpdateIn
from apps.appointment.services.moving import _move
from apps.appointment.services.series import (
    RECURRING_NO_STAFF,
    _book_window,
    _series_services,
)
from apps.appointment.services.writes import (
    CANNOT,
    CHANGE_OWN_ONLY,
    A,
    S,
    _actor,
    _event,
    _history,
    lock_appointments,
)
from apps.staff.models import Member
from apps.staff.queries.reads import resolve_member
from base.business import business_zone

PATTERN_CHANGED = _("The repeating appointment changed its pattern")


#: What a refusal says of a date that no longer fits.
_REFUSED_AS = {"slot_taken": "overlap"}


def _who(ctx: OperationContext, series: Recurring, data: RecurringUpdateIn) -> Member | None:
    """The professional the series ends with, whom the caller may book for."""
    member = resolve_member(data.staff_id, data.staff) if (data.staff_id or data.staff) else series.staff
    if member is not None and member != series.staff and not may_change(ctx, member.id):
        raise PermissionDenied(str(CHANGE_OWN_ONLY))
    return member


def _weekday(series: Recurring, data: RecurringUpdateIn, frequency: str) -> int | None:
    """The weekday it repeats on: only a weekly or biweekly series keeps one."""
    if frequency not in ("weekly", "biweekly"):
        return None
    if data.moves_to:
        return data.moves_to.weekday()
    asked = data.day_of_week if "day_of_week" in data.model_fields_set else series.day_of_week
    return data.from_date.weekday() if asked is None else asked


def _end_date(series: Recurring, data: RecurringUpdateIn) -> dt.date | None:
    """The series' last date: never before the day its appointment is taken to."""
    if "end_date" in data.model_fields_set:
        return data.end_date
    if series.end_date and data.moves_to:
        return max(series.end_date, data.moves_to)
    return series.end_date


def _rule(series: Recurring, data: RecurringUpdateIn, member: Member | None, services: list) -> dict:
    """The series' rule after the edit: what was sent, else what it had."""
    frequency = data.frequency or series.frequency
    minutes = data.duration_minutes
    if not minutes and data.services:
        minutes = sum(line["duration_minutes"] for line in lines_for(member, services))
    return {
        "frequency": frequency,
        "day_of_week": _weekday(series, data, frequency),
        "time": (data.time or series.time).replace(second=0, microsecond=0),
        "duration_minutes": minutes or series.duration_minutes,
        "end_date": _end_date(series, data),
        "staff": member,
        "staff_name": member.full_name if member else "",
        # A pause stays (by hand, or the customer's data erased); only a series that lost its professional
        # (Staff's termination) comes back once it gets one.
        "is_active": (series.is_active or series.staff is None) and member is not None,
    }


def _remaining(series: Recurring, data: RecurringUpdateIn) -> int | None:
    """How many appointments the series has left from the date of the edit on."""
    if "max_occurrences" in data.model_fields_set:
        return data.max_occurrences
    if not series.max_occurrences:
        return None
    return max(series.max_occurrences - engine.count_before(pattern_of(series), data.from_date), 1)


def _with_rule(ctx: OperationContext, series: Recurring, data: RecurringUpdateIn, rule: dict) -> Recurring:
    """The series that follows ``rule`` from the date on: itself from its first date, else a new one it is split into."""
    if data.from_date <= engine.first_date(pattern_of(series)):
        for field, value in rule.items():
            setattr(series, field, value)
        series.start_date = data.moves_to or series.start_date
        if "max_occurrences" in data.model_fields_set:
            series.max_occurrences = data.max_occurrences
        series.save()
        return series
    remaining = _remaining(series, data)
    series.end_date = data.from_date - dt.timedelta(days=1)
    series.save(update_fields=["end_date", "updated_at"])
    return Recurring.objects.create(
        customer=series.customer,
        customer_name=series.customer_name,
        start_date=data.moves_to or data.from_date,
        max_occurrences=remaining,
        split_from=series,
        created_by=_actor(ctx),
        **rule,
    )


def _cancel(ctx: OperationContext, appointment: Appointment) -> None:
    appointment.status = S.CANCELLED
    appointment.cancelled_at = timezone.now()
    appointment.cancellation_reason = str(PATTERN_CHANGED)
    # Its date is no longer one of the series: a pattern changed back books it again.
    appointment.occurrence_date = None
    appointment.save()
    _history(ctx, appointment, A.CANCELLED, reason=str(PATTERN_CHANGED))
    _event(ctx, events.APPOINTMENT_CANCELLED, appointment, by_customer=False)


def _refit(
    ctx: OperationContext, appointment: Appointment, target: Recurring, service_refs: list | None, day: dt.date
) -> tuple[bool, str]:
    """Whether ``appointment`` changed to follow ``target`` on ``day``, and why it could not (empty when it could)."""
    if target.staff is None:
        return False, "no_staff"
    wall = dt.datetime.combine(day, target.time)
    try:
        moved = _move(
            ctx,
            appointment,
            start=engine.aware(wall, business_zone()),
            minutes=target.duration_minutes,
            staff_id=target.staff.id,
            staff=None,
            service_refs=service_refs,
            by_customer=False,
            reason="",
            confirm_overlap=False,
            strict=True,
        )
    except engine.NonexistentTime:
        return False, "invalid_start"
    except Conflict as refusal:
        code = refusal.code.removeprefix("appointment.")
        return False, _REFUSED_AS.get(code, code)
    return moved, ""


def _skipped(appointment: Appointment, code: str) -> dict:
    message = str(RECURRING_NO_STAFF) if code == "no_staff" else verdict_message(code)
    return {"occurrence_date": appointment.occurrence_date, "code": code, "message": message}


def _take_to(
    ctx: OperationContext, appointment: Appointment, target: Recurring, service_refs: list | None, day: dt.date
) -> bool:
    """Takes the appointment the edit starts from to its new day (whether it changed); refuses the whole edit when it
    does not fit there."""
    held = Appointment.objects.filter(
        recurring=appointment.recurring_id, occurrence_date=day, deleted_at__isnull=True
    ).exclude(pk=appointment.pk)
    moved, code = (False, "overlap") if held.exists() else _refit(ctx, appointment, target, service_refs, day)
    if code:
        raise Conflict(_skipped(appointment, code)["message"], code=f"appointment.{code}")
    appointment.occurrence_date, appointment.recurring = day, target
    appointment.save(update_fields=["occurrence_date", "recurring", "updated_at"])
    return moved


def _is_taken(appointment: Appointment, data: RecurringUpdateIn) -> bool:
    """Whether ``appointment`` is the one the edit takes to another day."""
    return data.moves_to is not None and appointment.occurrence_date == data.from_date


def _changed(
    ctx: OperationContext, appointment: Appointment, target: Recurring, data: RecurringUpdateIn, in_pattern: bool
) -> tuple[Counter, str]:
    """Takes one booked appointment to ``target``: what became of it, and why it could not (empty when it could)."""
    if _is_taken(appointment, data):
        return Counter(moved=_take_to(ctx, appointment, target, data.services, data.moves_to)), ""
    if not in_pattern:
        _cancel(ctx, appointment)
        return Counter(cancelled=1), ""
    moved, code = _refit(ctx, appointment, target, data.services, appointment.occurrence_date)
    return Counter(moved=moved), code


def _apply(ctx: OperationContext, series: Recurring, target: Recurring, data: RecurringUpdateIn) -> dict:
    """Takes the dates booked from the date on to ``target``, and counts what became of each."""
    affected = appointments_from(series, data.from_date)
    affected = affected.filter(pk__in=lock_appointments(affected.values_list("id", flat=True)))
    pattern = pattern_of(target)
    moment = now()
    done, skipped = Counter(), []
    for appointment in affected.order_by("occurrence_date"):
        in_pattern = engine.contains(pattern, appointment.occurrence_date)
        reach = reach_of(appointment, moment)
        if reach is Reach.CHANGES:
            counted, code = _changed(ctx, appointment, target, data, in_pattern)
            done.update(counted)
            if code:
                skipped.append(_skipped(appointment, code))
        elif _is_taken(appointment, data):
            # Charged, started or over, it stays on its day: booking the new day too would give that week two.
            raise Conflict(str(CANNOT["reschedule"]), code="appointment.cannot_reschedule")
        else:
            done[reach] += 1
        if in_pattern and appointment.recurring_id != target.id:
            appointment.recurring = target
            appointment.save(update_fields=["recurring", "updated_at"])
    left_alone = {reach.value: done[reach] for reach in (Reach.CHARGED, Reach.OPEN_CHECK, Reach.STARTED)}
    return {
        "moved": done["moved"],
        "cancelled": done["cancelled"],
        "locked": sum(left_alone.values()),
        **left_alone,
        "skipped": skipped,
    }


@operation(
    "appointment.recurring.update",
    kind="command",
    permission=CHANGE_OWN,
    input=RecurringUpdateIn,
    output=RecurringUpdatedOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "from next week, move Teresa's repeating appointment to Wednesdays",
                "change Carmen's weekly appointment to 11 am from now on",
            ),
            "es": (
                "desde la semana que viene, la cita fija de Teresa pasa a los miércoles",
                "cambia la cita fija de Carmen a las 11:00 de aquí en adelante",
            ),
        },
        "description": "Edit a repeating appointment from one of its dates on (this and all following): its time, "
        "length, repetition, weekday, professional (by name) or services; moves_to takes that date to another day and "
        "the series follows it. Before that date nothing changes (the series "
        "is split); appointments already charged, with their check open, in progress or completed are left alone; the booked ones that still "
        "fall on the pattern move, the others are cancelled, and the ones that do not fit stay and are listed, "
        "and the new dates that cannot be booked are listed with the reason (next_from: the date the ones "
        "one run did not reach start from; appointment.recurring.materialize books them).",
        "risk": "normal",
        "check": ("appointment.staff.find", "appointment.service.find_all"),
        "summary": assistant_cards.series_change,
    },
)
def update_series(ctx: OperationContext, data: RecurringUpdateIn) -> dict:
    """Changes a repeating appointment from one of its dates on: its time, length, repetition, weekday, professional
    or services. Before that date nothing changes. moves_to takes that date to another day, and the rest follow it.
    The booked ones that still fit the pattern move and the others are cancelled; the ones charged, with their check
    open, in progress or completed are left alone. What does not fit comes with its reason, and next_from is the
    date appointment.recurring.materialize goes on from."""
    series = find_series(ctx, data.id, lock=True)
    if not may_change(ctx, series.staff_id):
        raise PermissionDenied(str(CHANGE_OWN_ONLY))
    # The last date can be neither before the change (a split starts there) nor before the series starts.
    starts = data.moves_to or max(data.from_date, series.start_date)
    if data.end_date is not None and data.end_date < starts:
        message = str(END_BEFORE_START)
        raise InvalidPayload(message, fields={"end_date": message})
    member = _who(ctx, series, data)
    services = resolve_services(data.services) if data.services else _series_services(series)
    if member is not None:
        check_member(member, services)
    target = _with_rule(ctx, series, data, _rule(series, data, member, services))
    if data.services or target is not series:
        target.lines.all().delete()
        RecurringService.objects.bulk_create(
            RecurringService(recurring=target, service=service, position=position)
            for position, service in enumerate(services)
        )
    outcome = _apply(ctx, series, target, data)
    record_event(ctx, events.RECURRING_UPDATED, {"id": str(series.id)})
    if target is not series:
        record_event(ctx, events.RECURRING_UPDATED, {"id": str(target.id)})
    new = {"booked": 0, "skipped": [], "next_from": None}
    if target.is_active:
        new = _book_window(ctx, target, from_date=data.moves_to or data.from_date)
    return {
        "recurring": load_series(target.id),
        **outcome,
        "booked": new["booked"],
        "not_booked": new["skipped"],
        "next_from": new["next_from"],
    }
