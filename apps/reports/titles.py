"""The title a new block is kept with, without the period it names. The report's period, above the notebook, sets the
dates of every block and the person changes it for all of them, so «Ventas del mes» would go on saying so over the
figures of a year. The chat is told to leave the period out and still names it now and then: it is taken off here, in
the Hub's two languages. A title that names two periods (a comparison) only reads as it was asked, and stays so."""

import re

#: What a title groups by when it says «hora del día» or «day of the week»: a unit of time, not a period.
_UNITS = frozenset(
    {"hora", "horas", "día", "días", "semana", "semanas", "mes", "meses", "año", "años"}
    | {"hour", "hours", "day", "days", "week", "weeks", "month", "months", "year", "years"}
)
#: What the business sells «del día»: its menu or its dish of the day, which is no period either.
_OF_THE_DAY = frozenset({"menú", "menús", "plato", "platos", "menu", "menus", "dish", "dishes"})
_KEEPS_WHAT_FOLLOWS = _UNITS | _OF_THE_DAY
_BEFORE = r"(?:(?:de|del|durante|en|para|for|of|in|during|over|from)\s+)?"
_NAMED = r"""
    hoy | ayer | today | yesterday
  | est[ea] \s+ (?:semana|mes|año) (?:\s+actual)?
  | (?:(?:el|la) \s+)? (?:semana|mes|año) \s+ (?:pasad[oa]|anterior|actual)
  | (?:los \s+)? últimos \s+ \d+ \s+ días
  | this \s+ (?:week|month|year)
  | (?:the \s+)? (?:last|past|previous) \s+ (?:week|month|year|\d+ \s+ days)
"""
_BARE = r"del \s+ (?:día|mes|año) | de \s+ la \s+ semana | (?:of|for) \s+ the \s+ (?:day|week|month|year)"
_PERIOD = re.compile(rf"\b(?:{_BEFORE}(?:{_NAMED})(?:'s)?|(?P<bare>{_BARE}))\b", re.IGNORECASE | re.VERBOSE)


def without_period(title: str) -> str:
    """``title`` without the one period it names, tidied; as it is when it names none or two, or is only a period."""
    spans = _spans(title)
    if len(spans) != 1:
        return title
    start, end = spans[0]
    left = _tidy(title[:start] + " " + title[end:])
    if not any(char.isalpha() for char in left):
        return title
    return left[0].upper() + left[1:] if title[0].isupper() else left


def _spans(title: str) -> list[tuple[int, int]]:
    """Where ``title`` names a period, two next to each other («del día de hoy») as one."""
    spans: list[tuple[int, int]] = []
    for found in _PERIOD.finditer(title):
        before = title[: found.start()].split()
        if found["bare"] and before and before[-1].lower() in _KEEPS_WHAT_FOLLOWS:
            continue
        if spans and not title[spans[-1][1] : found.start()].strip():
            spans[-1] = (spans[-1][0], found.end())
        else:
            spans.append(found.span())
    return spans


def _tidy(text: str) -> str:
    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"\s+([?!.,:;)])", r"\1", text)
    text = re.sub(r"([¿¡(])\s+", r"\1", text)
    return text.strip(" ,:;-–")
