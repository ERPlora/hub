"""The hours of a range of days (SCHEDULE-F11): the rule of each day and its opening spans, what the appointment
book crosses with each professional's availability."""

import datetime as dt

from live.context import OperationContext
from live.operations import operation

from apps.schedule import engine
from apps.schedule.schemas.hours import HoursRangeIn, HoursRangeOut
from base.business import zone_name

from .outputs import intervals_out
from .rows import load_calendar


@operation(
    "schedule.hours.for_range",
    kind="query",
    permission="schedule.view",
    input=HoursRangeIn,
    output=HoursRangeOut,
    expose_api=True,
)
def hours_for_range(ctx: OperationContext, data: HoursRangeIn) -> dict:
    """Returns the opening hours of each day of a range (1 to 366 days): the rule that governs each day and its
    opening spans as wall-clock date and time.

    The authoritative answer to when the business is open on given dates, holidays and temporary changes included: a
    booking fits when it lies inside one span of its day or of the eve (past midnight). For one moment use
    schedule.business.is_open.
    """
    date_to = data.date_to or data.date_from
    calendar = load_calendar(data.date_from, date_to)
    days = []
    for offset in range((date_to - data.date_from).days + 1):
        day = data.date_from + dt.timedelta(days=offset)
        rule = engine.rule_for(calendar, day)
        days.append(
            {
                "date": day,
                "source": rule.source,
                "rule_id": rule.rule_id,
                "name": rule.name,
                "is_closed": rule.is_closed,
                "intervals": intervals_out(rule.intervals),
                "spans": [
                    {"start": start, "end": end}
                    for start, end in engine.spans_of(rule, day)
                ],
            }
        )
    return {"timezone": zone_name(), "days": days}
