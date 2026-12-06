"""The assistant's cards of Schedules: what a special day or a temporary change is, when, and the hours it keeps — its
opening intervals, or that it is closed —, first, because a normal card's line is read from its start; the
special days loaded at once, each by its day and its name, and its hours when it is open, as their list says them; the
days of the week saved at once, each run of days with the same hours on one line. The hours are those the write keeps:
intervals sent with a day left closed are ignored. Data the write refuses keep the card as they came."""

from django.utils import translation
from django.utils.translation import pgettext
from live.assistant import NAMED, label
from live.context import OperationContext
from live.operations import get
from pydantic import BaseModel, ValidationError

from apps.schedule.engine import Interval
from apps.schedule.schemas.intervals import IntervalIn
from apps.schedule.schemas.overrides import OverrideIn
from apps.schedule.schemas.special_days import BulkSpecialDayIn, SpecialDayIn
from apps.schedule.schemas.week import SetDaysIn
from base.assistant import card_order
from base.assistant.card_period import period
from base.assistant.card_week import week_lines

#: What a special day or a temporary change keeps of its hours, said by one datum of the card.
HOURS = ("is_closed", "intervals")


def _language() -> str:
    return translation.get_language() or "en"


def _hours(op: str, data: BaseModel, fields: list[dict]) -> dict | None:
    """The datum that says the hours ``data`` keeps: its intervals as the card says them when open, else «Closed»."""
    if not data.is_closed:
        return next((field for field in fields if field["name"] == "intervals"), None)
    return {"name": "is_closed", "label": str(label(get(op), "is_closed", None)), "kind": "bool", "value": True}


def special_day(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """Its name, its day and its hours."""
    try:
        data = SpecialDayIn.model_validate(arguments)
    except ValidationError:
        return fields
    hours = _hours("schedule.special_day.create", data, fields)
    return card_order.put_first(fields, ("name", "date"), *([hours] if hours else []), dropped=HOURS)


def override(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """Its reason, its dates as one period and its hours."""
    try:
        data = OverrideIn.model_validate(arguments)
    except ValidationError:
        return fields
    when = {
        "name": "period",
        "label": pgettext("schedule card", "When"),
        "kind": "text",
        "value": period(data.start_date, data.end_date, _language()),
    }
    hours = _hours("schedule.override.create", data, fields)
    return card_order.put_first(
        fields, ("reason",), when, *([hours] if hours else []), dropped=("start_date", "end_date", *HOURS)
    )


def _opening(intervals: list[IntervalIn]) -> str:
    if len(intervals) == 1 and Interval(intervals[0].open_time, intervals[0].close_time).all_day:
        return pgettext("schedule card", "Open 24 hours")
    return ", ".join(period(interval.open_time, interval.close_time, _language()) for interval in intervals)


def special_days(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """Each day by its day and its name, and its hours when it is open."""
    try:
        data = BulkSpecialDayIn.model_validate(arguments)
    except ValidationError:
        return fields
    lines = [
        {"date": said["date"], "name": day.name, **({} if day.is_closed else {"hours": _opening(day.intervals)})}
        for day, said in zip(data.special_days, _said(fields), strict=True)
    ]
    return [{**field, "value": lines, NAMED: True} if field["name"] == "special_days" else field for field in fields]


def _said(fields: list[dict]) -> list[dict]:
    return next(field["value"] for field in fields if field["name"] == "special_days")


def week_days(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """Each run of days with the same hours on one line: its days by their names, and its hours or «Closed»."""
    try:
        data = SetDaysIn.model_validate(arguments)
    except ValidationError:
        return fields
    closed = pgettext("schedule card", "Closed")
    days = ((day.weekday, closed if day.is_closed else _opening(day.intervals)) for day in data.days)
    week = week_lines(days, _language())
    return [{**field, "value": week, NAMED: True} if field["name"] == "days" else field for field in fields]
