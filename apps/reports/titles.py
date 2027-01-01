"""The title a new block is kept with, without the period it names. The report's period, above the notebook, sets the
dates of every block and the person changes it for all of them, so «Ventas del mes» would go on saying so over the
figures of a year, and «Ventas de diciembre» over those of January. The chat is told to leave the period out and still
names it now and then: it is taken off here, in the Hub's two languages. A title that names two periods (a comparison)
only reads as it was asked, and stays so."""

import re

#: What a title groups by when it says «hora del día» or «day of the week»: a unit of time, not a period.
_UNITS = frozenset(
    {"hora", "horas", "día", "días", "semana", "semanas", "mes", "meses", "año", "años"}
    | {"hour", "hours", "day", "days", "week", "weeks", "month", "months", "year", "years"}
)
#: What the business sells «del día»: its menu or its dish of the day, which is no period either.
_OF_THE_DAY = frozenset({"menú", "menús", "plato", "platos", "menu", "menus", "dish", "dishes"})
_KEEPS_WHAT_FOLLOWS = _UNITS | _OF_THE_DAY
_BEFORE = r"(?:(?:de|del|durante|en|para|entre|for|of|in|on|during|over|from|between)\s+)?"
_MONTH = (
    r"(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre"
    r"|january|february|march|april|may|june|july|august|september|october|november|december)"
)
_YEAR = r"(?:19|20)\d{2}"
_DAY = r"\d{1,2}(?:st|nd|rd|th)?"
#: A day of a month in Spanish comes after «el», «del» or «día», after a colon, a comma or a dash, or starts the title:
#: in «Top 10 de diciembre» the number is the word's before it, and only «de diciembre» is the period.
_DAY_STARTS = r"(?: (?:el|día) \s+ | ^ | (?<=\bdel\s) | (?<=[:,–—-]\s) )"
_NAMED = rf"""
    {_DAY_STARTS} \d{{1,2}} (?: \s+ (?:al|a|y) \s+ (?:el \s+)? \d{{1,2}})? \s+ de \s+ {_MONTH} (?: \s+ de \s+ {_YEAR})?
  | {_MONTH} \s+ {_DAY} (?: \s+ (?:to|through|and) \s+ {_DAY})? (?: ,? \s+ {_YEAR})?
  | {_MONTH} (?: \s+ (?:de \s+)? {_YEAR})?
  | (?:(?:el \s+)? año \s+)? {_YEAR}
  | hoy | ayer | today | yesterday
  | est[ea] \s+ (?:semana|mes|año) (?:\s+actual)?
  | (?:(?:el|la) \s+)? (?:semana|mes|año) \s+ (?:pasad[oa]|anterior|actual)
  | (?:los \s+)? últimos \s+ \d+ \s+ días
  | this \s+ (?:week|month|year)
  | (?:the \s+)? (?:last|past|previous) \s+ (?:week|month|year|\d+ \s+ days)
"""
_BARE = r"del \s+ (?:día|mes|año) | de \s+ la \s+ semana | (?:of|for) \s+ the \s+ (?:day|week|month|year)"
_PERIOD = re.compile(rf"\b(?:{_BEFORE}(?:{_NAMED})(?:'s)?|(?P<bare>{_BARE}))\b", re.IGNORECASE | re.VERBOSE)
#: A month or a year left in a title once its period is taken off: it named a range or a comparison.
_MENTION = re.compile(rf"\b(?:{_MONTH}|{_YEAR})\b", re.IGNORECASE)
#: A month named alone, with no preposition, day nor year, is a period only at the start of a title: «December sales».
_MONTH_ALONE = re.compile(rf"{_MONTH}(?:'s)?", re.IGNORECASE)


def without_period(title: str) -> str:
    """``title`` without the one period it names, tidied; as it is when it names none or two, or is only a period."""
    spans = _spans(title)
    if len(spans) != 1:
        return title
    start, end = spans[0]
    left = _tidy(title[:start] + " " + title[end:])
    if not any(char.isalpha() for char in left) or _MENTION.search(left):
        return title
    return left[0].upper() + left[1:] if title[0].isupper() or start == 0 else left


def _spans(title: str) -> list[tuple[int, int]]:
    """Where ``title`` names a period, two next to each other («del día de hoy») as one."""
    spans: list[tuple[int, int]] = []
    for found in _PERIOD.finditer(title):
        before = title[: found.start()].split()
        if found["bare"] and before and before[-1].lower() in _KEEPS_WHAT_FOLLOWS:
            continue
        if before and _MONTH_ALONE.fullmatch(found[0]):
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
