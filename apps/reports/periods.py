"""A report's period as the days it covers. «This …» goes up to today; «last …» is the whole period before; the week
starts on Monday (ISO 8601). And the period in the words of a sentence, in the business's language."""

import datetime as dt
import re
from collections.abc import Callable

from babel.dates import format_date, format_skeleton
from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _

from base.business import babel_locale

#: How a sentence names a period of a day and of several, with its preposition.
ON_DAY = _("on %(day)s")
BETWEEN_DAYS = _("between %(start)s and %(end)s")
#: By the word a period starts with, the words a sentence cannot have right before it: «Entre entre el 1…», «On on…».
#: In English some only at the start of a sentence: inside it they may be the verb's («clocked in on December 29…»).
NEVER_BEFORE = {
    "el": "el|en|entre",
    "entre": "a lo largo del?|de|del|desde|durante|el|en|entre|para",
    "between": "between|during|from|of|(?-i:For|In|On)",
    "on": "between|during|from|of|on|(?-i:For|In)",
}

now: Callable[[], dt.datetime] = timezone.now


def today(zone: dt.tzinfo) -> dt.date:
    """The date it is now on ``zone``'s clock: the business's, never the server's."""
    return timezone.localtime(now(), zone).date()


def _month_start(day: dt.date) -> dt.date:
    return day.replace(day=1)


def _last_month(day: dt.date) -> tuple[dt.date, dt.date]:
    end = _month_start(day) - dt.timedelta(days=1)
    return _month_start(end), end


def _week_start(day: dt.date) -> dt.date:
    return day - dt.timedelta(days=day.weekday())


RELATIVE: dict[str, Callable[[dt.date], tuple[dt.date, dt.date]]] = {
    "today": lambda day: (day, day),
    "yesterday": lambda day: (day - dt.timedelta(days=1),) * 2,
    "last_7_days": lambda day: (day - dt.timedelta(days=6), day),
    "last_30_days": lambda day: (day - dt.timedelta(days=29), day),
    "this_week": lambda day: (_week_start(day), day),
    "last_week": lambda day: (_week_start(day) - dt.timedelta(days=7), _week_start(day) - dt.timedelta(days=1)),
    "this_month": lambda day: (_month_start(day), day),
    "last_month": _last_month,
    "this_year": lambda day: (day.replace(month=1, day=1), day),
    "last_year": lambda day: (dt.date(day.year - 1, 1, 1), dt.date(day.year - 1, 12, 31)),
}


def resolve(
    period: str, start: dt.date | None, end: dt.date | None, *, today: dt.date
) -> tuple[dt.date | None, dt.date | None]:
    """The first and last day of ``period`` on ``today``; ``custom`` is ``start`` and ``end``; no period, ``None``."""
    if period in RELATIVE:
        return RELATIVE[period](today)
    if period == "custom":
        return start, end
    return None, None


def in_words(start: dt.date | None, end: dt.date | None, language: str) -> str | None:
    """The period as a sentence names it, with its preposition: «el 25 de diciembre de 2026», «entre el 1 de enero y
    el 25 de diciembre de 2026»; the year once when both days share it. ``None`` for the whole time."""
    if start is None or end is None:
        return None
    locale = babel_locale(language)
    last = format_date(end, "long", locale=locale)
    with translation.override(language):
        if start == end:
            return str(ON_DAY) % {"day": last}
        same_year = start.year == end.year
        first = format_skeleton("MMMMd", start, locale=locale) if same_year else format_date(start, "long", locale=locale)
        return str(BETWEEN_DAYS) % {"start": first, "end": last}


def with_one_preposition(sentence: str, period: str | None) -> str:
    """``sentence`` with ``period`` (its ``in_words``) said once with its own preposition, whatever the code of the
    block wrote before it: «Entre entre el 1…» is «Entre el 1…», and «del el 29…», «del 29…»."""
    if period is None:
        return sentence
    first, days = period.split(" ", 1)
    # «entre el 29 de diciembre de 2026 y el 5 de enero» names two days, and only the first one is the period.
    other_day = r"(?! y el \d)" if first == "el" else ""
    if first == "el":
        sentence = re.sub(rf"\b([Dd])el? el (?={re.escape(days)})", r"\1el ", sentence)
    words = NEVER_BEFORE[first]
    repeated = rf"(?<!\w)(?P<before>(?i:{words})(?: (?:{words}))*) (?P<own>(?i:{first}) {re.escape(days)}){other_day}"
    return re.sub(repeated, _own_words, sentence)


def _own_words(found: re.Match) -> str:
    """The period alone, with the capital of the word it takes the place of. A capital inside a sentence is a name's
    («3 raciones de Entre Entre»), which stays."""
    inside = re.search(r"[\w,] $", found.string[: found.start()])
    before, own = found["before"], found["own"]
    if before[0].isupper() and inside:
        return found[0]
    return (own[0].upper() if before[0].isupper() else own[0].lower()) + own[1:]
