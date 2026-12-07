"""How a block's texts write a date, an amount, a number or a percentage: as the business's language does (CLDR, through
Babel), the way the Hub writes them elsewhere. The block's code has it as ``fmt``, with the language and the currency of
its ``params``."""

import datetime as dt
import math
from decimal import Decimal

from babel import Locale, UnknownLocaleError
from babel.dates import format_date, format_interval
from babel.numbers import format_currency, format_decimal, format_percent

ENGLISH = "en"
#: The decimals a text keeps of a number: the most a block's figure shows, so that both say the same.
DECIMALS = 3


class Text:
    def __init__(self, language: str = "", currency: str = "") -> None:
        try:
            self.locale: Locale = Locale.parse((language or ENGLISH).replace("_", "-"), sep="-")
        except (ValueError, UnknownLocaleError):
            self.locale = Locale.parse(ENGLISH)
        self.currency = currency

    def date(self, value) -> str:
        """A day, a moment of it or its ISO text («2026-12-01»): «1 de diciembre de 2026»."""
        return format_date(_day(value), "long", locale=self.locale)

    def date_range(self, start, end) -> str:
        """From one day to another as the language joins them: «1–6 de diciembre de 2026»."""
        return format_interval(_day(start), _day(end), "yMMMMd", locale=self.locale)

    def amount(self, value) -> str:
        """In the business's currency, with its decimals: «1.234,50 €»."""
        if not self.currency:
            raise ValueError("params has no currency to write an amount with")
        return format_currency(_number(value), self.currency, locale=self.locale)

    def number(self, value) -> str:
        """A quantity with at most three decimals, and only those it carries: «1.234,5»."""
        return format_decimal(_rounded(value), locale=self.locale)

    def percent(self, value) -> str:
        """A percentage with at most three decimals (21.5 is 21.5 %): «21,5 %»."""
        return format_percent(_rounded(value) / 100, locale=self.locale, decimal_quantization=False)


def _day(value) -> dt.date:
    if isinstance(value, dt.datetime):
        return value.date()
    if isinstance(value, dt.date):
        return value
    if isinstance(value, str):
        return dt.datetime.fromisoformat(value).date()
    raise TypeError(f"not a date, a datetime or an ISO date: {value!r}")


def _rounded(value) -> Decimal:
    """A calculation with floats leaves noise beyond the third decimal (a third is 33.333333333333326)."""
    value = _number(value)
    return round(value if isinstance(value, Decimal) else Decimal(str(value)), DECIMALS)


def _number(value) -> Decimal | float:
    if not isinstance(value, Decimal):
        try:
            value = float(value)
        except (TypeError, ValueError):
            raise TypeError(f"not a number: {value!r}") from None
    if not math.isfinite(value):
        raise ValueError(f"no number to write: {value!r}")
    return value
