"""A week on an assistant's card: each run of days in a row with the same hours on one line, its first and last day by
their names as the person's language writes an interval (CLDR), with those hours. A week said as a list of days would
show only how many it has."""

from collections.abc import Iterable

from base.business import babel_locale
from base.weekdays import weekday_name


def week_lines(days: Iterable[tuple[int, str]], language: str) -> list[dict]:
    """``days`` as ``(weekday, its hours in words)``, 0 = Monday; a day without hours says only its name."""
    runs: list[list] = []
    for weekday, hours in sorted(days):
        if runs and runs[-1][1] == weekday - 1 and runs[-1][2] == hours:
            runs[-1][1] = weekday
        else:
            runs.append([weekday, weekday, hours])
    return [{"days": _days(first, last, language), **({"hours": hours} if hours else {})} for first, last, hours in runs]


def _days(first: int, last: int, language: str) -> str:
    if first == last:
        return weekday_name(first, language)
    pattern = babel_locale(language).interval_formats[None]
    return pattern.replace("{0}", weekday_name(first, language)).replace("{1}", weekday_name(last, language))
