"""The rule of a repeating appointment, and how one stands for whoever reads an appointment it booked."""

import datetime as dt

from apps.appointment import engine
from apps.appointment.models.series import Recurring

from .business import today


def pattern_of(series: Recurring) -> engine.Pattern:
    return engine.Pattern(
        series.frequency,
        series.day_of_week,
        series.start_date,
        series.end_date,
        series.max_occurrences,
    )


def _is_finished(series: Recurring) -> bool:
    """It has no date left from today on, so there is nothing to book."""
    if series.end_date is None and series.max_occurrences is None:
        return False
    return engine.dates(pattern_of(series), until=today() - dt.timedelta(days=1))[1] is None


def series_state(series: Recurring | None) -> str | None:
    """How the repeating appointment of an appointment stands (``SeriesState``); ``None`` when it comes from none.
    A deleted one keeps its appointments, which go on naming it."""
    if series is None:
        return None
    if series.deleted_at is not None:
        return "deleted"
    if _is_finished(series):
        return "finished"
    return "active" if series.is_active else "paused"
