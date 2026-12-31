"""The business's own data as the Hub shows it: its clock, its currency and the names of what the SaaS
registered.

The SaaS owns the business's name, country, time zone and language (CLAUDE.md, «Contrato SaaS ↔ Hub»): it pushes them
in ``PUT /internal/hubs/{id}`` and the Hub keeps them in its registry, never asking. The currency is not chosen
anywhere: it is the one the business's country pays in (CLDR, through Babel), as Square, SumUp or Zettle fix it by the
merchant's country; a business without a country (a demo) is in euros, ERPlora's market. Names come in the person's
language, with a capital letter (CLDR writes «euro», «español»); a code CLDR does not know is shown as it is. An
amount is written here and nowhere else in the server (``money_text``), as the browser writes it. So is the clock:
``business_zone`` is the one reading of the business's time zone, for every hour told to a person and every wall-clock
time read from one (hub#687).
"""

import datetime as dt
import unicodedata
from decimal import Decimal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from babel import Locale, UnknownLocaleError
from babel.dates import format_date, format_time, get_datetime_format
from babel.numbers import (
    format_currency,
    format_decimal,
    format_percent,
    get_currency_name,
    get_currency_precision,
    get_currency_symbol,
    get_territory_currencies,
)
from django.conf import settings
from django.utils import timezone, translation

from base.tenancy.context import current_hub

#: The currency of a business without a country (a demo): ERPlora's market.
DEFAULT_CURRENCY = "EUR"
#: The unit of a count of things: a price for them names no unit.
COUNT_UNIT = "ud"
#: ERPlora's market (ISO 3166-1 alpha-2): the country of a business without one (a demo, ERPlora's own hub without its
#: row) for every rule by country (:func:`country_or_market`).
MARKET_COUNTRY = "ES"
#: Changes of currency newer than the CLDR that Babel ships: country → (currency, since). Bulgaria adopted the euro on
#: 1 January 2026; Babel 2.18 still gives the lev with no end.
ADOPTED_SINCE: dict[str, tuple[str, dt.date]] = {"BG": ("EUR", dt.date(2026, 1, 1))}


def zone_of(name: str) -> dt.tzinfo:
    """The zone ``name`` (IANA) says, or the deployment's when it says none Python knows."""
    try:
        return ZoneInfo(name)
    # Empty or malformed: ValueError; unknown («Mars/Olympus», a folder like «America»): ZoneInfoNotFoundError.
    except (ZoneInfoNotFoundError, ValueError):
        return timezone.get_current_timezone()


def business_zone() -> dt.tzinfo:
    """The clock of the business at work: the zone of the hub of the active context (``control.Hub.timezone``), the
    deployment's on the platform's or when it has none. Raises ``HubContextMissing`` with no context, as a hub's model
    does: no hour is told on a clock nobody chose."""
    hub = current_hub()
    return zone_of(hub.timezone if hub else "")


def paper_date(moment: dt.datetime) -> str:
    """``moment`` on the business's clock as the device's app prints the date of a receipt, a bill or a cash report,
    as it comes: «21/11/2026 15:41»."""
    return f"{timezone.localtime(moment, business_zone()):%d/%m/%Y %H:%M}"


def paper_time(moment: dt.datetime) -> str:
    """``moment`` on the business's clock as the device's app prints the time of a kitchen order: «15:41»."""
    return f"{timezone.localtime(moment, business_zone()):%H:%M}"


def time_text(at: dt.time, *, language: str | None = None) -> str:
    """``at``, a time of the wall clock, as the screens write one in a sentence (``formatTimeOfDay`` of @erplora/ui), in
    ``language`` (the active one by default): «8:00 PM», «20:00»."""
    return format_time(at.replace(tzinfo=None), "short", locale=_reader_locale(language))


def moment_text(moment: dt.datetime, *, language: str | None = None) -> str:
    """``moment`` as the screens write an instant (``formatDateTime`` of @erplora/ui), in ``language`` (the active one by
    default): «Dec 31, 2026, 8:00 PM», «31 dic 2026, 20:00». An aware one is read on the business's clock; a naive one
    already is a time of it."""
    wall = timezone.localtime(moment, business_zone()) if timezone.is_aware(moment) else moment
    locale = _reader_locale(language)
    day, hour = format_date(wall.date(), "medium", locale=locale), format_time(wall.time(), "short", locale=locale)
    return get_datetime_format("medium", locale=locale).replace("{1}", day).replace("{0}", hour)


def zone_name(zone: dt.tzinfo | None = None) -> str:
    """The IANA name of ``zone``, by default the business's: what a screen shows and what the browser reads."""
    zone = zone or business_zone()
    return getattr(zone, "key", str(zone))


def country_or_market(country: str) -> str:
    """The country (ISO 3166-1 alpha-2, upper-case) a business with ``country`` is in for every rule by country: its
    own, or ERPlora's market (:data:`MARKET_COUNTRY`, Spain) without one, as a demo is (hub#682). The one reading of
    it: the Home's national steps (``base.home.setup_steps.applies_to_country``) and VeriFactu's «only in Spain» ask it here."""
    return country.strip().upper() or MARKET_COUNTRY


def currency_of(country: str, *, today: dt.date | None = None) -> str:
    """The currency ``country`` (ISO 3166-1 alpha-2) pays in today; the euro without one CLDR knows."""
    if len(country) != 2:
        return DEFAULT_CURRENCY
    today = today or timezone.localdate()
    adopted = ADOPTED_SINCE.get(country.upper())
    if adopted and today >= adopted[1]:
        return adopted[0]
    found = get_territory_currencies(country.upper(), start_date=today, tender=True)
    return found[0] if found else DEFAULT_CURRENCY


def currency_decimals(currency: str) -> int:
    """The decimals of ``currency`` (ISO 4217): 2 in EUR, 0 in JPY."""
    return get_currency_precision(currency)


def currency_symbol(currency: str, language: str) -> str:
    """The symbol CLDR writes ``currency`` with in ``language``: «€»; «$» and «£» in English, «US$» in Spanish; the code
    itself when CLDR has no other («PLN»). A printed document carries it for the device to put beside each amount."""
    return get_currency_symbol(currency, locale=babel_locale(language))


def money_text(cents: int | Decimal, currency: str, *, language: str | None = None, grouped: bool = True) -> str:
    """``cents`` (minor units of ``currency``, with its decimals: 1550 is 15.50, and ¥1,550 in yen) as the Hub writes
    money, the same as the browser (``Intl.NumberFormat``): «PLN 15.50», «€15.50», «15,50 PLN», «¥1,500».

    CLDR's pattern for ``language`` (the active one by default) with CLDR's currency spacing, which Babel skips (flow
    money-text). The thousands are grouped as every screen paints them, but with ``grouped=False``, for an
    export its import reads back. A fraction of a minor unit (a unit price without VAT, 0.8264 €) keeps its decimals.
    """
    cents = Decimal(cents)
    whole = cents == cents.to_integral_value()
    units = cents.scaleb(-get_currency_precision(currency))
    locale = _reader_locale(language)
    text = format_currency(
        units if whole else units.normalize(),
        currency,
        locale=locale,
        group_separator=grouped,
        decimal_quantization=whole,
    )
    return _spaced(text, get_currency_symbol(currency, locale=locale))


def percent_text(percent: Decimal, *, language: str | None = None) -> str:
    """``percent`` (21 is 21 %) as the Hub writes a percentage, the same as the browser (``Intl.NumberFormat``), in
    ``language`` (the active one by default): «21 %», «21%», «5,2 %»."""
    locale = _reader_locale(language)
    return format_percent(percent / 100, locale=locale, decimal_quantization=False)


def quantity_text(quantity: Decimal, *, language: str | None = None) -> str:
    """``quantity`` as the screens write one (``formatQuantity`` of @erplora/ui, the browser's ``Intl.NumberFormat``), in
    ``language`` (the active one by default): every decimal it carries and none it does not need («0,532», «2»)."""
    locale = _reader_locale(language)
    return format_decimal(quantity.normalize(), locale=locale, decimal_quantization=False)


def quantity_with_unit(quantity: Decimal, unit: str, *, language: str | None = None) -> str:
    """``quantity`` with the unit it is counted in, as the browser writes it (``quantityWithUnit``): «0,25 kg»; a count
    of units bare, «2»."""
    text = quantity_text(quantity, language=language)
    return text if not unit or unit == COUNT_UNIT else f"{text} {unit}"


def price_per(price_quantity: Decimal | str | int, pricing_unit: str, *, language: str | None = None) -> str:
    """What a price is for when that is not one unit, as the browser writes it (``pricePer``): «kg», «100 g»,
    «100 ud»; nothing for a price of one unit."""
    if not pricing_unit:
        return ""
    quantity = Decimal(price_quantity)
    if quantity != 1:
        # Unlike a quantity of units («2»), a price for many says what it counts: «3,50 € / 100 ud».
        return f"{quantity_text(quantity, language=language)} {pricing_unit}"
    return "" if pricing_unit == COUNT_UNIT else pricing_unit


def name_per_quantity(name: str, price_quantity: Decimal, unit: str, *, language: str | None = None) -> str:
    """``name`` with the quantity of ``unit`` its price is for, as an invoice line names an item priced for more than one
    unit, so its quantity counts those and its price is theirs: «Tornillo (100 ud)», «Saffron (100 g)»."""
    return f"{name} ({quantity_text(price_quantity, language=language)} {unit})"


def per_unit_price(money: str, price_quantity: Decimal | str | int, pricing_unit: str, *, language: str | None = None) -> str:
    """A price as written (``money``) with what it is for when that is not one unit, as the till and the table's menu
    write it in the browser (``perUnitPrice``): «32,00 € / kg», «6,50 € / 100 g»; a price for units, as written."""
    per = price_per(price_quantity, pricing_unit, language=language)
    return f"{money} / {per}" if per else money


def _spaced(text: str, symbol: str) -> str:
    """CLDR's currency spacing (root ``currencySpacing``): a symbol whose side towards the figure is no sign (``S*``)
    nor space (``Z*``), a code in letters, is kept off a digit by a no-break space («PLN 15.50», «-PLN 15.50»); a sign
    of its own touches it («€15.50», «MX$15.50»)."""
    at = text.find(symbol) if symbol else -1
    if at < 0:
        return text
    end = at + len(symbol)
    if text[end : end + 1].isdecimal() and _letter(symbol[-1]):
        return f"{text[:end]}\xa0{text[end:]}"
    if at and text[at - 1].isdecimal() and _letter(symbol[0]):
        return f"{text[:at]}\xa0{text[at:]}"
    return text


def _letter(char: str) -> bool:
    return unicodedata.category(char)[0] not in "SZ"


def currency_label(currency: str, language: str) -> str:
    """«EUR · Euro»: the code, then its name in ``language``."""
    return f"{currency} · {_capital(get_currency_name(currency, locale=babel_locale(language)))}"


def country_name(country: str, language: str) -> str:
    """«España» / «Spain»; the code itself when CLDR does not name it, and nothing without one."""
    if not country:
        return ""
    name = babel_locale(language).territories.get(country.upper())
    return _capital(name) if name else country


def language_name(code: str, language: str) -> str:
    """«Español» / «Spanish»: the language ``code`` named in ``language``."""
    if not code:
        return ""
    name = babel_locale(language).languages.get(code.lower())
    return _capital(name) if name else code


def babel_locale(language: str) -> Locale:
    """``language`` as Django writes it (``es-es``) or as Babel does (``es_ES``); English for one CLDR does not know."""
    try:
        return Locale.parse((language or "en").replace("_", "-"), sep="-")
    except (ValueError, UnknownLocaleError):
        return Locale.parse("en")


def _reader_locale(language: str | None) -> Locale:
    """The language of who reads: ``language``, or else the active one."""
    return babel_locale(language or translation.get_language() or settings.LANGUAGE_CODE)


def _capital(text: str) -> str:
    return text[:1].upper() + text[1:]
