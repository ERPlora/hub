"""The diary's rules without a database: queries/ and services/ feed them what they read.

- **Can this time be booked?** (``verdict``) The first reason that refuses wins, in this order:
  ``invalid_start`` (it does not end after it starts), ``in_past`` and ``too_soon`` (only for the
  customer and the series: the front desk books for right now and in the past), ``too_far`` (beyond the
  maximum advance, in business days; 0 lifts it), ``outside_schedule`` (the business's hours),
  ``outside_staff_hours`` (the professional's shift and time off), ``blocked`` and ``overlap``.
- **The margin after an appointment** keeps its professional from another appointment, never from the hours or a
  block: an appointment is taken up to its end plus its margin, and the booking judged up to its end plus its own.
- **The processing time of its services** (a colour acting) frees its professional for another appointment, never from
  the hours or a block: what an appointment takes, margin included, leaves out its processing spans, and so does what
  the booking judged takes. The customer stays in her appointment from start to end.
- **The business's hours** come from Schedules per day, as wall-clock spans: a booking fits when it
  lies inside one span of its day or of the eve (past midnight), and it may end at closing. A day no
  rule reaches (``restricted`` false) refuses nothing, as the current product did.
- **The professional's hours** come from Staff per day: with a schedule, the booking fits inside what
  is left of a shift; without one, only an approved absence refuses.
- **Free times** (``slots``) step through the calendar window by the slot interval and keep the
  starts that pass ``verdict`` whole. The front desk never sees the past but does see the times inside
  the notice (marked); with overlaps allowed it also sees a taken time. The customer sees neither.
- **The spans a professional works** (``windows``) are the same hours, inside the same window, without the
  blocks and the appointments: when they work, not when they are free.
- **The clock** is the business's: an instant is shown on it (``wall``) and a wall time read on it
  (``aware``); a wall time the change of time skips does not exist, a repeated one is its first time.
  What lasts counts real time (``ends_at``): the nights the clock changes, 60 minutes are 60 minutes and
  end at another wall time.
- **Series** repeat by RFC 5545 rules through ``dateutil.rrule``: every day, every week or two on a
  weekday (the first one from the start date), or every month on the start date's day (the last day of
  a shorter month); they end on a date (included) or after a number of dates counted from the start.
"""

import datetime as dt
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any
from zoneinfo import ZoneInfo

from dateutil.rrule import DAILY, MONTHLY, WEEKLY, rrule

#: The reasons a time cannot be booked, in the order they are judged.
CODES = (
    "invalid_start",
    "in_past",
    "too_soon",
    "too_far",
    "outside_schedule",
    "outside_staff_hours",
    "blocked",
    "overlap",
)
#: How many dates a series enumerates at most (a daily series of 27 years).
MAX_DATES = 10_000

Span = tuple[dt.datetime, dt.datetime]
Hours = tuple[dt.time, dt.time]
#: When a booking frees its professional: (minutes from its start, minutes long) of each processing time.
Processing = tuple[tuple[int, int], ...]


class NonexistentTime(ValueError):
    """A wall-clock time the change of time skips (02:30 on the last Sunday of March in Madrid)."""


@dataclass(frozen=True)
class Rules:
    """The business's booking rules (the app's settings)."""

    min_notice: int = 60
    max_advance_days: int = 90
    allow_overlap: bool = True
    calendar_start_hour: int = 8
    calendar_end_hour: int = 20
    slot_interval: int = 15


@dataclass(frozen=True)
class BusinessDay:
    """A day of Schedules: ``restricted`` when a rule governs it; its opening spans, naive wall-clock."""

    date: dt.date
    restricted: bool
    spans: tuple[Span, ...] = ()


@dataclass(frozen=True)
class StaffDay:
    """A day of Staff: whether a schedule governs it, what is left of its shifts, and its absences.

    An absence is ``(start, end)``; ``(None, None)`` is the whole day.
    """

    date: dt.date
    has_schedule: bool
    available: tuple[Hours, ...] = ()
    absences: tuple[tuple[dt.time | None, dt.time | None], ...] = ()


@dataclass(frozen=True)
class Period:
    """A blocked period or another appointment: aware instants, and what names it."""

    start: dt.datetime
    end: dt.datetime
    id: Any = None
    label: str = ""
    #: Minutes after its end an appointment still keeps its professional (the largest margin of its services).
    margin: int = 0
    #: When, inside it, an appointment frees its professional (its services' processing time).
    processing: Processing = ()


@dataclass(frozen=True)
class Keeps:
    """What a booking keeps its professional for besides its span: ``margin`` minutes after it, and inside it the
    ``processing`` spans it frees."""

    margin: int = 0
    processing: Processing = ()


@dataclass(frozen=True)
class Agenda:
    """Everything a verdict needs about one professional (or nobody) over some days."""

    zone: ZoneInfo
    rules: Rules
    business: Mapping[dt.date, BusinessDay] = field(default_factory=dict)
    #: ``None``: no professional to judge (the business's agenda alone).
    staff: Mapping[dt.date, StaffDay] | None = None
    blocks: Sequence[Period] = ()
    busy: Sequence[Period] = ()
    #: Minutes after its end the booking judged keeps its professional (the largest margin of its services).
    margin: int = 0
    #: When, inside it, the booking judged frees its professional (its services' processing time).
    processing: Processing = ()


@dataclass(frozen=True)
class Slot:
    start: dt.datetime
    end: dt.datetime
    #: Inside the minimum notice: only the front desk is offered it.
    within_notice: bool = False


# ── The clock ──────────────────────────────────────────────────────────────────────────────────


def wall(moment: dt.datetime, zone: ZoneInfo) -> dt.datetime:
    """``moment`` as the business's naive wall-clock date and time."""
    return moment.astimezone(zone).replace(tzinfo=None)


def aware(moment: dt.datetime, zone: ZoneInfo) -> dt.datetime:
    """A naive wall time read on the business's clock (an aware one only converted to it)."""
    if moment.tzinfo is not None:
        return moment.astimezone(zone)
    instant = moment.replace(tzinfo=zone, fold=0)
    if wall(instant.astimezone(dt.UTC), zone) != moment:
        raise NonexistentTime(moment.isoformat())
    return instant


def midnight(day: dt.date, zone: ZoneInfo) -> dt.datetime:
    """The instant the business's ``day`` starts."""
    return aware(dt.datetime.combine(day, dt.time()), zone)


def ends_at(start: dt.datetime, minutes: int) -> dt.datetime:
    """The instant something that starts at ``start`` and lasts ``minutes`` of real time ends, in UTC.

    In UTC because Python adds to and compares two times of one ``ZoneInfo`` by their wall clock: the nights the
    clock changes the sum would end an hour off, and an end at the wall time of its start (02:30 the first time
    plus an hour) would not read as after it. ``wall`` and ``astimezone`` show it on the business's clock.
    """
    return start.astimezone(dt.UTC) + dt.timedelta(minutes=minutes)


# ── Can this time be booked? ───────────────────────────────────────────────────────────────────


def _touches(start: dt.datetime, end: dt.datetime, period: Period) -> bool:
    return period.start < end and start < period.end


def processing(phases: Iterable[tuple[int, int, int]]) -> Processing:
    """When a booking frees its professional, from each service's ``(minutes, processing, finishing)`` one after the
    other: each processing time comes after its service's application, the minutes left by the other two."""
    spans = []
    offset = 0
    for minutes, acting, finishing in phases:
        if acting:
            spans.append((offset + minutes - acting - finishing, acting))
        offset += minutes
    return tuple(spans)


def _held(start: dt.datetime, end: dt.datetime, margin: int, acting: Processing) -> list[Span]:
    """What ``[start, end)`` keeps its professional for: up to its end plus ``margin``, without the processing spans
    that fall inside it. In UTC, as ``ends_at``."""
    finish = end.astimezone(dt.UTC)
    free = [(ends_at(start, offset), min(ends_at(start, offset + minutes), finish)) for offset, minutes in acting]
    return _without([(start.astimezone(dt.UTC), ends_at(end, margin))], free)


def overlapping(agenda: Agenda, start: dt.datetime, end: dt.datetime) -> list[Period]:
    """The other appointments of the professional that ``[start, end)`` touches, each with its margin and processing
    time and ``[start, end)`` with the agenda's."""
    mine = _held(start, end, agenda.margin, agenda.processing)
    return [
        period
        for period in agenda.busy
        if any(
            other_start < my_end and my_start < other_end
            for my_start, my_end in mine
            for other_start, other_end in _held(period.start, period.end, period.margin, period.processing)
        )
    ]


def _opening_spans(agenda: Agenda, day: dt.date) -> list[Span] | None:
    """The spans of ``day`` and of its eve (its overnight tail); ``None`` when no rule governs ``day``."""
    today = agenda.business.get(day)
    if today is None or not today.restricted:
        return None
    eve = agenda.business.get(day - dt.timedelta(days=1))
    return list(today.spans) + list(eve.spans if eve else ())


def _absence_span(day: dt.date, start: dt.time | None, end: dt.time | None) -> Span:
    if start is None or end is None:
        return dt.datetime.combine(day, dt.time()), dt.datetime.combine(day + dt.timedelta(days=1), dt.time())
    return dt.datetime.combine(day, start), dt.datetime.combine(day, end)


def _fits_business(agenda: Agenda, begin: dt.datetime, finish: dt.datetime) -> bool:
    spans = _opening_spans(agenda, begin.date())
    return spans is None or any(opens <= begin and finish <= closes for opens, closes in spans)


def _fits_staff(agenda: Agenda, begin: dt.datetime, finish: dt.datetime) -> bool:
    if agenda.staff is None:
        return True
    day = agenda.staff.get(begin.date())
    if day is None:
        return True
    same_day = finish.date() == begin.date()
    if day.has_schedule:
        return same_day and any(
            start <= begin.time() and finish.time() <= end
            for start, end in day.available
        )
    # Without a schedule a booking may cross midnight: compare it with the absence's own day.
    return not any(
        absence_start < finish and begin < absence_end
        for absence_start, absence_end in (_absence_span(day.date, *absence) for absence in day.absences)
    )


def verdict(  # noqa: PLR0911
    agenda: Agenda,
    start: dt.datetime,
    end: dt.datetime,
    *,
    now: dt.datetime,
    customer: bool,
) -> str | None:
    """The first reason ``[start, end)`` cannot be booked (``CODES``), or ``None`` when it can.

    ``customer``: the customer books (or a series), so the past and the notice count and overlapping
    is never allowed.
    """
    rules = agenda.rules
    if end <= start:
        return "invalid_start"
    if customer and start < now:
        return "in_past"
    if customer and start < now + dt.timedelta(minutes=rules.min_notice):
        return "too_soon"
    begin, finish = wall(start, agenda.zone), wall(end, agenda.zone)
    if rules.max_advance_days > 0:
        last = wall(now, agenda.zone).date() + dt.timedelta(days=rules.max_advance_days)
        if begin.date() > last:
            return "too_far"
    if not _fits_business(agenda, begin, finish):
        return "outside_schedule"
    if not _fits_staff(agenda, begin, finish):
        return "outside_staff_hours"
    if any(_touches(start, end, block) for block in agenda.blocks):
        return "blocked"
    if overlapping(agenda, start, end) and (customer or not rules.allow_overlap):
        return "overlap"
    return None


# ── Free times ─────────────────────────────────────────────────────────────────────────────────


def slots(
    agenda: Agenda,
    day: dt.date,
    minutes: int,
    *,
    now: dt.datetime,
    customer: bool,
) -> list[Slot]:
    """The starts of ``day`` where ``minutes`` fit whole (see the module's docstring)."""
    rules = agenda.rules
    first = rules.calendar_start_hour * 60
    last = rules.calendar_end_hour * 60
    step = max(1, rules.slot_interval)
    notice = now + dt.timedelta(minutes=rules.min_notice)
    midnight_wall = dt.datetime.combine(day, dt.time())
    window_end = midnight_wall + dt.timedelta(minutes=last)
    out: list[Slot] = []
    for minute in range(first, last, step):
        try:
            start = aware(midnight_wall + dt.timedelta(minutes=minute), agenda.zone)
        except NonexistentTime:
            continue
        end = ends_at(start, minutes)
        if start < now or wall(end, agenda.zone) > window_end:
            continue
        if verdict(agenda, start, end, now=now, customer=customer) is None:
            out.append(Slot(start, end.astimezone(agenda.zone), within_notice=start < notice))
    return out


# ── The spans of a day the professional works ──────────────────────────────────────────────────


def _clipped(spans: Sequence[Span], bounds: Sequence[Span]) -> list[Span]:
    """Where ``spans`` and ``bounds`` overlap."""
    return [
        (max(start, low), min(end, high))
        for start, end in spans
        for low, high in bounds
        if max(start, low) < min(end, high)
    ]


def _without(spans: list[Span], cuts: Sequence[Span]) -> list[Span]:
    for cut_start, cut_end in cuts:
        spans = [
            piece
            for start, end in spans
            for piece in ((start, min(end, cut_start)), (max(start, cut_end), end))
            if piece[0] < piece[1]
        ]
    return spans


def _merged(spans: list[Span]) -> list[Span]:
    out: list[Span] = []
    for start, end in sorted(spans):
        if out and start <= out[-1][1]:
            out[-1] = (out[-1][0], max(out[-1][1], end))
        else:
            out.append((start, end))
    return out


def _staff_spans(agenda: Agenda, day: dt.date, window: Span) -> list[Span]:
    staff_day = agenda.staff.get(day) if agenda.staff is not None else None
    if staff_day is None:
        return [window]
    if staff_day.has_schedule:
        return [
            (dt.datetime.combine(day, start), dt.datetime.combine(day, end))
            for start, end in staff_day.available
        ]
    return _without([window], [_absence_span(day, *absence) for absence in staff_day.absences])


def windows(agenda: Agenda, day: dt.date) -> list[Span]:
    """The spans of ``day`` the professional works, inside the calendar window the free times step through.

    The business's hours, crossed with what is left of the shift (or, without a schedule, the day minus the
    absences); without a professional, the business's hours alone. Blocks and appointments do not cut them, and
    spans that touch are one. Instants on the business's clock, as the free times.
    """
    midnight_wall = dt.datetime.combine(day, dt.time())
    window = (
        midnight_wall + dt.timedelta(hours=agenda.rules.calendar_start_hour),
        midnight_wall + dt.timedelta(hours=agenda.rules.calendar_end_hour),
    )
    opening = _opening_spans(agenda, day)
    spans = _clipped([window] if opening is None else opening, [window])
    spans = _clipped(spans, _staff_spans(agenda, day, window))
    return [(_instant(start, agenda.zone), _instant(end, agenda.zone)) for start, end in _merged(spans)]


def _instant(moment: dt.datetime, zone: ZoneInfo) -> dt.datetime:
    # Unlike ``aware``, a wall time the change of time skips is read with the offset before it: 02:00 is 03:00.
    return moment.replace(tzinfo=zone).astimezone(dt.UTC).astimezone(zone)


# ── Series ─────────────────────────────────────────────────────────────────────────────────────


@dataclass(frozen=True)
class Pattern:
    """A series' rule: how often, on which weekday, from when, until when or how many times."""

    frequency: str
    day_of_week: int | None
    start_date: dt.date
    end_date: dt.date | None = None
    max_occurrences: int | None = None


def first_date(pattern: Pattern) -> dt.date:
    """The series' first date: its start date, or the first of its weekday from it."""
    if pattern.frequency in ("weekly", "biweekly") and pattern.day_of_week is not None:
        ahead = (pattern.day_of_week - pattern.start_date.weekday()) % 7
        return pattern.start_date + dt.timedelta(days=ahead)
    return pattern.start_date


def _rule(pattern: Pattern) -> rrule:
    start = first_date(pattern)
    begin = dt.datetime.combine(start, dt.time())
    count = pattern.max_occurrences
    if pattern.frequency == "daily":
        return rrule(DAILY, dtstart=begin, count=count)
    if pattern.frequency in ("weekly", "biweekly"):
        interval = 1 if pattern.frequency == "weekly" else 2
        return rrule(WEEKLY, interval=interval, dtstart=begin, count=count)
    if start.day <= 28:
        return rrule(MONTHLY, bymonthday=start.day, dtstart=begin, count=count)
    # The 29th to the 31st: the last of 28…day the month has (the last day of a shorter month).
    return rrule(
        MONTHLY,
        bymonthday=tuple(range(28, start.day + 1)),
        bysetpos=-1,
        dtstart=begin,
        count=count,
    )


def _walk(pattern: Pattern):
    """The series' dates in order, up to its end date (included)."""
    for index, moment in enumerate(_rule(pattern)):
        day = moment.date()
        if index >= MAX_DATES or (
            pattern.end_date is not None and day > pattern.end_date
        ):
            return
        yield day


def dates(pattern: Pattern, until: dt.date) -> tuple[list[dt.date], dt.date | None]:
    """The series' dates up to ``until`` (included), and its next date after it (``None``: no more)."""
    out: list[dt.date] = []
    for day in _walk(pattern):
        if day > until:
            return out, day
        out.append(day)
    return out, None


def contains(pattern: Pattern, day: dt.date) -> bool:
    """``day`` is one of the series' dates."""
    for candidate in _walk(pattern):
        if candidate >= day:
            return candidate == day
    return False


def count_before(pattern: Pattern, cut: dt.date) -> int:
    """How many of the series' dates fall before ``cut``."""
    count = 0
    for day in _walk(pattern):
        if day >= cut:
            break
        count += 1
    return count
