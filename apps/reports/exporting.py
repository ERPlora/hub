"""What every export writes of a report: the report as its notebook shows it to whoever exports (each block with the last
result that person calculated, ``reports.report.detail``), and its name, period, figures, cells and tables in their
language. Nothing here calculates nor reads the database: the reads of ``queries`` hand the report in."""

import datetime as dt
import json
import re
from dataclasses import dataclass
from decimal import Decimal
from typing import Any, get_args

from babel.numbers import format_decimal
from django.utils.translation import gettext, pgettext_lazy
from django.utils.translation import gettext_lazy as _

from apps.reports.models import Report
from apps.reports.schemas import RunnerErrorOut
from base.assistant.cards import moment
from base.business import babel_locale, business_zone, currency_decimals, money_text, percent_text

UNTITLED = _("Untitled report")
ALL_TIME = pgettext_lazy("reports period", "All time")
CALCULATED = _("Calculated by %(name)s on %(moment)s")
NOT_CALCULATED = _("This block has not been calculated.")
NO_DATA = _("No data in this period.")
TOO_SLOW = _("The calculation took too long.")
FAILED = _("This block could not be calculated.")
CATEGORY = pgettext_lazy("reports chart data", "Category")
VALUE = pgettext_lazy("reports chart data", "Value")
YES, NO = _("Yes"), _("No")
#: What the isolated function says of a failure: words for the model, not for a person.
RUNNER_ERRORS = frozenset(get_args(RunnerErrorOut.model_fields["kind"].annotation))
#: What some computer refuses in a file's name.
REFUSED = re.compile(r'[<>:"/\\|?*\x00-\x1f]+')
#: The longest a file's name grows before its extension.
NAME_LENGTH = 100
DAY = re.compile(r"\d{4}-\d{2}-\d{2}")
INSTANT = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?")
NOTHING = "—"


@dataclass(frozen=True)
class Seen:
    """A report as its notebook shows it to whoever exports it, who is the one who calculated every result it holds."""

    report: dict[str, Any]
    by: str
    language: str
    currency: str


def name(report: dict[str, Any]) -> str:
    return report["title"] or gettext(UNTITLED)


def file_name(text: str, extension: str) -> str:
    """``text`` as a file's name, with a dash for what no computer takes, cut short, and ``extension``."""
    return f"{REFUSED.sub('-', text)[:NAME_LENGTH].strip('-. ')}.{extension}"


def period_text(report: dict[str, Any], language: str) -> str:
    if report["period"] == Report.Period.CUSTOM and report["period_from"] and report["period_to"]:
        days = (moment(day.isoformat(), "date", language) for day in (report["period_from"], report["period_to"]))
        return " – ".join(days)
    if report["period"]:
        return str(Report.Period(report["period"]).label)
    return gettext(ALL_TIME)


def calculated_text(seen: Seen) -> str:
    """Who calculated the report and when its latest block was; nothing when no block has a result."""
    moments = [block["result"]["calculated_at"] for block in seen.report["blocks"] if block["result"]]
    latest = max((at for at in moments if at), default=None)
    if latest is None:
        return ""
    when = moment(latest.isoformat(), "date-time", seen.language)
    return gettext(CALCULATED) % {"name": seen.by, "moment": when}


def reason(result: dict[str, Any] | None) -> str | None:
    """Why a block has no outputs to export, as a person reads it; ``None`` for one calculated."""
    if result is None:
        return gettext(NOT_CALCULATED)
    if result["status"] == "empty":
        return gettext(NO_DATA)
    if result["status"] != "failed":
        return None
    error = result["error"] or {}
    if error.get("reason") == "timeout":
        return gettext(TOO_SLOW)
    if error.get("reason") in RUNNER_ERRORS or not error.get("message"):
        return gettext(FAILED)
    # The Hub's own words, said when it was calculated: the data that could not be read, the function that was away.
    return error["message"]


def outputs(block: dict[str, Any]) -> list[dict[str, Any]]:
    result = block["result"]
    return result["outputs"] if result and result["status"] == "done" else []


def data_outputs(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The tables and charts among ``items``: what a sheet or a CSV carries."""
    return [item for item in items if item["type"] in {"table", "chart"}]


def as_table(output: dict[str, Any]) -> tuple[list[str], list[list[Any]]]:
    """A table's columns and rows; a chart's as a table of its categories and values."""
    if output["type"] == "table":
        return output["columns"], output["rows"]
    rows = [[label, value] for label, value in zip(output["labels"], output["values"], strict=False)]
    return [str(CATEGORY), str(VALUE)], rows


def column_formats(output: dict[str, Any]) -> dict[int, str]:
    """The format its code gave each column that holds amounts or percentages, by the column's place; a chart's
    values are its second column."""
    if output["type"] == "chart":
        marked = output.get("format", "number")
        return {1: marked} if marked in {"currency", "percent"} else {}
    formats = output.get("formats") or {}
    columns, _ = as_table(output)
    return {at: formats[column] for at, column in enumerate(columns) if column in formats}


def is_number(value: Any) -> bool:
    return isinstance(value, int | float) and not isinstance(value, bool)


def figure_text(figure: dict[str, Any], seen: Seen) -> str:
    """A figure as the language of whoever exports writes it: an amount in the business's currency with its decimals, a
    percentage (21 is 21 %) and a number with up to three decimals."""
    if figure["value"] is None:
        return NOTHING
    value = Decimal(str(figure["value"]))
    if figure["format"] == "currency":
        cents = round(value.scaleb(currency_decimals(seen.currency)))
        return money_text(cents, seen.currency, language=seen.language)
    if figure["format"] == "percent":
        return percent_text(round(value, 3).normalize(), language=seen.language)
    return format_decimal(value, locale=babel_locale(seen.language))


def cell_text(value: Any, language: str) -> str:
    """A cell of a table as the language writes it: its figures, its days and its moments; a text as it is."""
    if value is None:
        return ""
    if isinstance(value, bool):
        return gettext(YES if value else NO)
    if isinstance(value, int | float):
        return format_decimal(Decimal(str(value)), locale=babel_locale(language))
    if isinstance(value, str):
        return _date_text(value, language) or value
    return json.dumps(value, ensure_ascii=False)


def moment_of(value: Any) -> dt.date | dt.datetime | None:
    """A cell that holds an ISO day or moment, as one (a moment on the business's clock, without its offset); ``None``
    for any other."""
    if not isinstance(value, str):
        return None
    try:
        if DAY.fullmatch(value):
            return dt.date.fromisoformat(value)
        if INSTANT.fullmatch(value):
            instant = dt.datetime.fromisoformat(value)
            return instant.astimezone(business_zone()).replace(tzinfo=None) if instant.tzinfo else instant
    except ValueError:
        return None
    return None


def _date_text(value: str, language: str) -> str | None:
    if DAY.fullmatch(value):
        return moment(value, "date", language)
    if INSTANT.fullmatch(value):
        return moment(value, "date-time", language)
    return None
