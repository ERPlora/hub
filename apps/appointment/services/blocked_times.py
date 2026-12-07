"""The blocked times of the diary (APPOINTMENT-F16): one block or one that repeats, and how either goes."""

import datetime as dt

from live.context import OperationContext
from live.errors import InvalidPayload, NotFound
from live.operations import operation
from live.outbox import record_event

from apps.appointment import assistant_cards
from apps.appointment import engine, events
from apps.appointment.models.blocked_times import BlockedTime, BlockedTimeSeries
from apps.appointment.queries.blocked_times import BLOCK_NOT_FOUND, blocked_out
from apps.appointment.queries.business import read_moment
from apps.appointment.schemas.blocked_times import (
    FOLLOWS_TOO_EARLY,
    REPEAT_TOO_EARLY,
    BlockedTimeCreateIn,
    BlockedTimeDeleteIn,
    BlockedTimeOut,
    BlockedTimeRepeatIn,
    BlockedTimeUpdateIn,
)
from apps.appointment.schemas.fields import DeletedOut
from apps.appointment.services.writes import _actor
from apps.staff.queries.reads import resolve_member
from base.business import business_zone

MANAGE_SCHEDULE = "appointment.manage_schedule"
WEEKLY = ("weekly", "biweekly")

DELETE_ASKS = {
    "en": ("remove the block on Friday afternoon", "unblock the agenda on Christmas Eve"),
    "es": ("quita el bloqueo del viernes por la tarde", "desbloquea la agenda de Nochebuena"),
}


def lock_block(block_id) -> BlockedTime:
    """The block, locked until the end of the command; ``NotFound`` when it is gone."""
    block = BlockedTime.objects.select_for_update(of=("self",)).filter(pk=block_id).first()
    if block is None:
        raise NotFound(str(BLOCK_NOT_FOUND), code="appointment.blocked_time_not_found")
    return block


def first_day(block: BlockedTime) -> dt.date:
    """The business day a block is placed on: the day it starts."""
    return engine.wall(block.start, business_zone()).date()


def span(series: BlockedTimeSeries, day: dt.date) -> dict:
    """When the block of ``day`` starts and ends: whole days from midnight to midnight, else its time and length."""
    if series.all_day:
        zone = business_zone()
        last = day + dt.timedelta(days=series.duration_minutes // (24 * 60))
        return {"start": engine.midnight(day, zone), "end": engine.midnight(last, zone)}
    start = engine.aware(dt.datetime.combine(day, series.time), business_zone())
    return {"start": start, "end": engine.ends_at(start, series.duration_minutes)}


def block_span(start, end, all_day: bool) -> tuple[dt.datetime, dt.datetime]:
    """When a block that starts and ends at these business times starts and ends: a whole-day one covers its days
    from midnight to midnight."""
    zone = business_zone()
    if not all_day:
        return read_moment(start, "start"), read_moment(end, "end")
    first = engine.wall(start, zone).date()
    last = engine.wall(end, zone).date()
    return engine.midnight(first, zone), engine.midnight(last + dt.timedelta(days=1), zone)


def check_repeat(data) -> None:
    """A repetition cannot end before the first day of the block it repeats."""
    first = engine.wall(data.start, business_zone()).date()
    if data.repeat is not None and data.repeat.until < first:
        message = str(REPEAT_TOO_EARLY)
        raise InvalidPayload(message, fields={"repeat.until": message})


def kept(data, name: str, current):
    """What the change sends for ``name``, or what the block already has when it sends nothing."""
    value = getattr(data, name)
    return current if value is None else value


def member_of(data, current):
    """The professional of a change: the one it names, the whole business when it sends it empty, or the block's own
    when it says nothing."""
    if data.staff_id or data.staff:
        return resolve_member(data.staff_id, data.staff)
    return None if {"staff_id", "staff"} & data.model_fields_set else current


def write_series(data, member, start, end, series: BlockedTimeSeries | None = None) -> BlockedTimeSeries:
    """The repeating block that follows ``data`` from ``start`` to ``end`` (``series`` itself, emptied, when it is
    sent), and one block per date of its rule."""
    zone = business_zone()
    first = engine.wall(start, zone)
    days = (engine.wall(end, zone).date() - first.date()).days
    fields = dict(
        title=data.title,
        block_type=data.block_type,
        staff=member,
        reason=data.reason,
        frequency=data.repeat.frequency,
        day_of_week=first.weekday() if data.repeat.frequency in WEEKLY else None,
        start_date=first.date(),
        end_date=data.repeat.until,
        time=None if data.all_day else first.time().replace(second=0, microsecond=0),
        duration_minutes=days * 24 * 60 if data.all_day else int((end - start).total_seconds() // 60),
        all_day=data.all_day,
    )
    if series is None:
        series = BlockedTimeSeries.objects.create(**fields)
    else:
        BlockedTime.objects.filter(series=series).delete()
        for name, value in fields.items():
            setattr(series, name, value)
        series.save()
    pattern = engine.Pattern(series.frequency, series.day_of_week, series.start_date, series.end_date)
    BlockedTime.objects.bulk_create(
        BlockedTime(
            series=series, title=series.title, block_type=series.block_type, staff=member,
            reason=series.reason, all_day=series.all_day, **span(series, day),
        )
        for day in engine.dates(pattern, series.end_date)[0]
    )
    return series


@operation(
    "appointment.blocked_time.create",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE_SCHEDULE,
    input=BlockedTimeCreateIn,
    output=BlockedTimeOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "block the agenda on Christmas Eve",
                "block Inés's Friday afternoon for a training",
                "block Ana's lunch every day this month",
            ),
            "es": (
                "bloquea la agenda el día de Nochebuena",
                "bloquea la tarde del viernes de Inés por una formación",
                "bloquea la comida de Ana todos los días de este mes",
            ),
        },
        "description": "Block a period of the agenda (a break, a lunch, a meeting, a training, a holiday): for the whole "
        "business or one professional (by name), between two wall-clock times or whole days (all_day), once or repeated "
        "(repeat: how often and its last day). Nobody books it.",
        "risk": "normal",
        "summary": assistant_cards.blocked_time,
    },
)
def create_blocked_time(ctx: OperationContext, data: BlockedTimeCreateIn) -> dict:
    member = member_of(data, None)
    check_repeat(data)
    start, end = block_span(data.start, data.end, data.all_day)
    series_id = None
    if data.repeat is None:
        block = BlockedTime.objects.create(
            title=data.title, block_type=data.block_type, start=start, end=end, all_day=data.all_day,
            staff=member, reason=data.reason, created_by=_actor(ctx),
        )
    else:
        series = write_series(data, member, start, end)
        series_id = str(series.id)
        block = first_of(series)
    record_event(
        ctx,
        events.BLOCKED_TIME_CREATED,
        {"id": str(block.id), "staff_id": str(member.id) if member else None, "series_id": series_id},
    )
    return blocked_out(block)


@operation(
    "appointment.blocked_time.delete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE_SCHEDULE,
    input=BlockedTimeDeleteIn,
    output=DeletedOut,
    expose_api=True,
    ai={
        "asks": DELETE_ASKS,
        "description": "Remove a blocked period: its time can be booked again. One the person names by its title or "
        "its day is found with appointment.blocked_time.list, from today on when no day is said. A period that "
        "repeats goes from the day chosen on when the scope is «following».",
        "risk": "high",
    },
)
def delete_blocked_time(ctx: OperationContext, data: BlockedTimeDeleteIn) -> dict:
    block = lock_block(data.id)
    series_id = None
    if data.scope == "following" and block.series is not None:
        series_id = end_before(block)
    else:
        block.delete()
    record_event(ctx, events.BLOCKED_TIME_DELETED, {"id": str(data.id), "series_id": series_id})
    return {"id": data.id}


def first_of(series: BlockedTimeSeries) -> BlockedTime:
    """The first date of a repeating block."""
    return BlockedTime.objects.filter(series=series).order_by("start", "id").first()


def change_one(block: BlockedTime, data: BlockedTimeUpdateIn) -> None:
    """Change the block sent alone: what the change does not send, the block keeps."""
    if {"staff_id", "staff"} & data.model_fields_set:
        block.staff = member_of(data, block.staff)
    for name in ("title", "block_type", "reason"):
        setattr(block, name, kept(data, name, getattr(block, name)))
    zone = business_zone()
    start = engine.wall(kept(data, "start", block.start), zone)
    end = engine.wall(kept(data, "end", block.end), zone)
    block.start, block.end = block_span(start, end, kept(data, "all_day", block.all_day))
    block.save()


def change_following(block: BlockedTime, data: BlockedTimeUpdateIn) -> BlockedTime:
    """Change ``block`` and every date that repeats with it from its day on. Its repetition keeps what the change does
    not send: it changes as a whole when the day is its first one, or it is split and the part before that day stays."""
    series = block.series
    cut = first_day(block)
    zone = business_zone()
    new = BlockedTimeCreateIn(
        title=kept(data, "title", series.title),
        block_type=kept(data, "block_type", series.block_type),
        start=engine.wall(kept(data, "start", block.start), zone),
        end=engine.wall(kept(data, "end", block.end), zone),
        all_day=kept(data, "all_day", series.all_day),
        reason=kept(data, "reason", series.reason),
        repeat=data.repeat or BlockedTimeRepeatIn(frequency=series.frequency, until=series.end_date),
    )
    if new.start.date() < cut:
        message = str(FOLLOWS_TOO_EARLY)
        raise InvalidPayload(message, fields={"start": message})
    check_repeat(new)
    pattern = engine.Pattern(series.frequency, series.day_of_week, series.start_date, series.end_date)
    whole = cut <= engine.first_date(pattern)
    if whole:
        return first_of(write_series(new, member_of(data, series.staff), new.start, new.end, series))
    BlockedTime.objects.filter(series=series, end__gt=engine.midnight(cut, zone)).delete()
    series.end_date = cut - dt.timedelta(days=1)
    series.save(update_fields=["end_date"])
    tail = write_series(new, member_of(data, series.staff), new.start, new.end)
    tail.split_from = series
    tail.save(update_fields=["split_from"])
    return first_of(tail)


@operation(
    "appointment.blocked_time.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE_SCHEDULE,
    input=BlockedTimeUpdateIn,
    output=BlockedTimeOut,
    expose_api=True,
    ai={
        "asks": {
            "en": ("move Friday's block to the afternoon", "make Ana's lunch break last until three"),
            "es": ("pasa el bloqueo del viernes a la tarde", "haz que la pausa de comida de Ana dure hasta las tres"),
        },
        "description": "Change a blocked period: its title, type, times or whole days, professional (by name) or why. "
        "One that repeats changes on its own (scope «one») or from the day chosen on (scope «following»).",
        "risk": "normal",
    },
)
def update_blocked_time(ctx: OperationContext, data: BlockedTimeUpdateIn) -> dict:
    block = lock_block(data.id)
    if data.scope == "following" and block.series is not None:
        block = change_following(block, data)
    else:
        change_one(block, data)
    said = blocked_out(block)
    record_event(ctx, events.BLOCKED_TIME_UPDATED, {"id": said["id"], "series_id": said["series_id"]})
    return said


def end_before(block: BlockedTime) -> str | None:
    """Remove ``block`` and every one that repeats from its day on. Its repetition ends the day before, or goes
    altogether when nothing is left before it; the id of the one that goes on."""
    series = block.series
    cut = first_day(block)
    pattern = engine.Pattern(series.frequency, series.day_of_week, series.start_date, series.end_date)
    if cut <= engine.first_date(pattern):
        series.delete()
        return None
    BlockedTime.objects.filter(series=series, end__gt=engine.midnight(cut, business_zone())).delete()
    series.end_date = cut - dt.timedelta(days=1)
    series.save()
    return str(series.id)
