"""What a notebook opened from a list starts with: the list's days are the report's period, so they stop being filters of
its data. The list itself says which filters are its days, wherever its screen takes them from: a filter of its table, a
picker above it or the day the screen is on."""

import datetime as dt
import typing
from dataclasses import dataclass
from typing import Any

from live.operations import registry

from apps.reports import sources
from apps.reports.schemas import ReportCreateIn, ReportSourceIn


@dataclass(frozen=True)
class Opening:
    """The first state of a notebook, by the fields of ``Report``."""

    sources: list[dict[str, Any]]
    period: str
    period_from: dt.date | None
    period_to: dt.date | None


def opening(data: ReportCreateIn) -> Opening:
    """``data`` with the days of its first list that has them as its period: those the list is asked with, or the whole
    time when it is asked without them. A period that ``data`` gives stays, and so do the filters of its lists."""
    kept = [{**source.model_dump(), "dates": day_filters(source.key)} for source in data.sources]
    dated = next((index for index, item in enumerate(kept) if item["dates"]), None)
    if "period" in data.model_fields_set or dated is None:
        return Opening(kept, data.period, data.period_from, data.period_to)
    first, last = _days(data.sources[dated], kept[dated]["dates"])
    if first is None or last is None:
        return Opening(kept, "", None, None)
    kept[dated]["params"] = _without_days(kept[dated])
    return Opening(kept, "custom", first, last)


def day_filters(key: str) -> tuple[str, str] | None:
    """The two filters of the first and the last day of the list of the source ``key``, ``None`` when it has none."""
    if key in sources.SOURCES:
        return sources.SOURCES[key].date_filters
    fields = registry[key].input.model_fields
    for name, field in fields.items():
        last = f"{name.removesuffix('_from')}_to"
        if name.endswith("_from") and last in fields and _is_day(field.annotation):
            return name, last
    return None


def _is_day(annotation: Any) -> bool:
    return annotation is dt.date or any(_is_day(part) for part in typing.get_args(annotation))


def _days(source: ReportSourceIn, names: tuple[str, str]) -> tuple[dt.date | None, dt.date | None]:
    read = registry[sources.source_of(source.key).operation].input.model_validate(source.params)
    return getattr(read, names[0]), getattr(read, names[1])


def _without_days(item: dict[str, Any]) -> dict[str, Any]:
    """The filters of ``item`` but its days; all of them when its list cannot be asked without its days."""
    if sources.needs_days(sources.source_of(item["key"], [item])):
        return item["params"]
    return {name: value for name, value in item["params"].items() if name not in item["dates"]}
