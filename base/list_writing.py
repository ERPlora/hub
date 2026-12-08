"""How the Hub writes the words of a list's file (``live.list_files.Writing``): an amount in its currency as the screens
write it (``base.business``), a figure with the language's separators and a day, a moment or a time as CLDR's medium
day and short time, in the language of the person who downloads it."""

import datetime as dt
from dataclasses import dataclass
from decimal import Decimal

from babel.numbers import format_decimal
from live.list_files import Figure, Moment, Money

from base.assistant.cards import moment
from base.business import babel_locale, currency_decimals, currency_symbol, money_text


@dataclass(frozen=True)
class BusinessWriting:
    language: str

    def units(self, value: Money) -> Decimal:
        return Decimal(value.cents).scaleb(-currency_decimals(value.currency))

    def money(self, value: Money) -> str:
        return money_text(value.cents, value.currency, language=self.language)

    def money_format(self, currency: str) -> str:
        return money_format(currency, self.language)

    def figure(self, value: Figure) -> str:
        return format_decimal(value, locale=babel_locale(self.language))

    def moment(self, value: Moment) -> str:
        kind = "date-time" if isinstance(value, dt.datetime) else "time" if isinstance(value, dt.time) else "date"
        return moment(value.isoformat(), kind, self.language) or ""


def money_format(currency: str, language: str) -> str:
    """Excel's format of an amount with the decimals and the symbol of ``currency``."""
    decimals = currency_decimals(currency)
    return f'#,##0{"." + "0" * decimals if decimals else ""} "{currency_symbol(currency, language)}"'
