"""The business's own data as the Hub shows it: what ``base.business`` derives and names.

The SaaS owns the country, the time zone and the language (it pushes them in ``PUT /internal/hubs/{id}``); the
currency is not chosen anywhere: it is the one the country pays in (CLDR, through Babel), as Square, SumUp or Zettle
fix it by the merchant's country. A business without a country (a demo) is in euros, ERPlora's market.
"""

import datetime as dt
from decimal import Decimal

import pytest
from django.utils import translation

from base import business

TODAY = dt.date(2026, 10, 24)


@pytest.mark.parametrize(
    ("country", "currency"),
    [("ES", "EUR"), ("PT", "EUR"), ("FR", "EUR"), ("PL", "PLN"), ("SE", "SEK"), ("DK", "DKK"), ("es", "EUR")],
)
def test_the_currency_is_the_one_the_country_pays_in(country, currency):
    assert business.currency_of(country, today=TODAY) == currency


def test_bulgaria_pays_in_euros_since_2026_though_the_cldr_of_babel_still_says_lev():
    # Bulgaria adopted the euro on 1 January 2026 (Council decision of 8 July 2025); Babel 2.18's CLDR has no end to BGN.
    assert business.currency_of("BG", today=TODAY) == "EUR"
    assert business.currency_of("BG", today=dt.date(2025, 12, 31)) == "BGN"


@pytest.mark.parametrize("country", ["", "ZZ", "X"])
def test_without_a_country_it_knows_the_currency_is_the_euro(country):
    assert business.currency_of(country, today=TODAY) == "EUR"


@pytest.mark.parametrize(
    ("country", "read"),
    [("ES", "ES"), ("PL", "PL"), ("pl", "PL"), (" PT ", "PT"), ("", "ES"), ("  ", "ES")],
)
def test_a_business_without_a_country_is_in_erploras_market_spain(country, read):
    """hub#682: a demo, or ERPlora's own hub without its row, is in ERPlora's market, Spain, for every rule by country
    (the Home's national steps, VeriFactu); a business with one is in its own, whatever its case."""
    assert business.country_or_market(country) == read


def test_a_currency_that_has_no_cents_says_so():
    assert (business.currency_decimals("EUR"), business.currency_decimals("HUF"), business.currency_decimals("JPY")) == (
        2,
        2,
        0,
    )


@pytest.mark.parametrize(
    ("currency", "language", "symbol"),
    [
        ("EUR", "es", "€"),
        ("EUR", "en", "€"),
        ("USD", "en", "$"),
        ("GBP", "en", "£"),
        ("JPY", "en", "¥"),
        ("USD", "es", "US$"),
        ("PLN", "en", "PLN"),
        ("RON", "es", "RON"),
    ],
)
def test_the_symbol_of_a_currency_is_the_one_cldr_writes_in_the_language(currency, language, symbol):
    # The paper carries it for the device to put beside each amount; without a narrower one, CLDR's is the code.
    assert business.currency_symbol(currency, language) == symbol


def test_the_symbol_reads_the_language_as_django_writes_it_and_english_for_one_cldr_does_not_know():
    assert business.currency_symbol("USD", "es-es") == "US$"
    assert business.currency_symbol("GBP", "xx") == "£"


@pytest.mark.parametrize(
    ("language", "country", "currency", "spoken"),
    [
        ("es", "España", "EUR · Euro", "Español"),
        ("en", "Spain", "EUR · Euro", "Spanish"),
    ],
)
def test_the_names_are_in_the_person_s_language_with_a_capital(language, country, currency, spoken):
    assert business.country_name("ES", language) == country
    assert business.currency_label("EUR", language) == currency
    assert business.language_name("es", language) == spoken


def test_another_currency_is_named_in_the_person_s_language():
    assert business.currency_label("PLN", "es") == "PLN · Esloti polaco"
    assert business.currency_label("PLN", "en") == "PLN · Polish Zloty"


def test_a_code_it_does_not_know_is_shown_as_it_is():
    assert (business.country_name("QQ", "es"), business.language_name("xx", "es")) == ("QQ", "xx")
    assert (business.country_name("", "es"), business.language_name("", "es")) == ("", "")


#: What the browser writes for the same amount (``new Intl.NumberFormat(language, {style: "currency", currency})``, Node
#: 26), copied as it prints: a currency written in letters is kept off the figure by a no-break space (U+00A0, CLDR's
#: currency spacing), a sign of its own («€», «¥», «$») touches it. Babel's ``format_currency`` skips that spacing and
#: glues «PLN15.50». In Spanish the thousands are grouped from four digits, as every screen of the Hub paints them,
#: where Intl's default would not.
AS_INTL = [
    (1550, "PLN", "en", "PLN\xa015.50"),
    (1550, "CHF", "en", "CHF\xa015.50"),
    (1550, "EUR", "en", "€15.50"),
    (1550, "EUR", "es", "15,50\xa0€"),
    (1550, "PLN", "es", "15,50\xa0PLN"),
    (1500, "JPY", "en", "¥1,500"),
    (-1550, "PLN", "en", "-PLN\xa015.50"),
    (123456, "PLN", "en", "PLN\xa01,234.56"),
    (-123456, "CHF", "en", "-CHF\xa01,234.56"),
    (-123456, "PLN", "es", "-1.234,56\xa0PLN"),
    (-1550, "USD", "en", "-$15.50"),
    (1550, "MXN", "en", "MX$15.50"),
    # A locale whose code follows the figure with no space in its pattern (Khmer, Luba-Katanga): spaced too.
    (1550, "PLN", "km", "15.50\xa0PLN"),
    (1550, "PLN", "lu", "15,50\xa0PLN"),
]


@pytest.mark.parametrize(("cents", "currency", "language", "text"), AS_INTL)
def test_an_amount_is_written_as_the_browser_writes_it(cents, currency, language, text):
    # flow: money-text — the server and the app in the browser write the same amount the same way.
    assert business.money_text(cents, currency, language=language) == text


def test_an_amount_is_written_in_the_active_language_by_default():
    with translation.override("en"):
        assert business.money_text(1550, "PLN") == "PLN\xa015.50"
    with translation.override("es"):
        assert business.money_text(1550, "PLN") == "15,50\xa0PLN"


def test_a_locale_that_already_spaces_the_code_is_not_spaced_twice():
    assert business.money_text(1550, "CHF", language="de-ch") == "CHF\xa015.50"


@pytest.mark.parametrize("language", ["es-es", "es_ES", "es"])
def test_the_language_is_read_as_django_or_as_babel_writes_it(language):
    assert business.money_text(1550, "PLN", language=language) == "15,50\xa0PLN"


def test_an_amount_to_read_back_is_written_without_grouping():
    assert business.money_text(123456, "PLN", language="en", grouped=False) == "PLN\xa01234.56"
    assert business.money_text(123456, "EUR", language="es", grouped=False) == "1234,56\xa0€"


def test_a_fraction_of_a_minor_unit_keeps_its_decimals():
    # A unit price without VAT (0.8264 €) is not rounded to the cent; a whole number of cents keeps the currency's.
    assert business.money_text(Decimal("82.64"), "EUR", language="es") == "0,8264\xa0€"
    assert business.money_text(Decimal("82.64"), "PLN", language="en") == "PLN\xa00.8264"
    assert business.money_text(Decimal("8200"), "EUR", language="en") == "€82.00"


@pytest.mark.parametrize(
    ("price_quantity", "pricing_unit", "language", "text"),
    [
        (Decimal("1.000"), "kg", "es", "32,00\xa0€ / kg"),
        ("100.000", "g", "es", "32,00\xa0€ / 100 g"),
        ("0.5", "kg", "en", "32,00\xa0€ / 0.5 kg"),
        ("0.5", "kg", "es", "32,00\xa0€ / 0,5 kg"),
        (Decimal("1.000"), "ud", "es", "32,00\xa0€"),
    ],
)
def test_a_price_says_what_it_is_for_when_that_is_not_one_unit(price_quantity, pricing_unit, language, text):
    # The same words as the till and the table's menu in the browser (perUnitPrice): «32,00 € / kg».
    assert business.per_unit_price("32,00\xa0€", price_quantity, pricing_unit, language=language) == text


@pytest.mark.parametrize(
    ("price_quantity", "pricing_unit", "language", "per"),
    [
        (Decimal("1.000"), "kg", "es", "kg"),
        ("100.000", "g", "es", "100 g"),
        ("0.5", "l", "es", "0,5 l"),
        ("1500", "g", "en", "1,500 g"),
        (Decimal("1.000"), "ud", "es", ""),
        ("1", "", "es", ""),
    ],
)
def test_what_a_price_is_for_is_nothing_for_one_unit(price_quantity, pricing_unit, language, per):
    # What the barcode label prints after its price (hub#3632), as pricePer of the browser writes it.
    assert business.price_per(price_quantity, pricing_unit, language=language) == per


def test_a_price_for_many_units_says_how_many():
    # Screws at 3,50 € the hundred, on the label and the public menu, read as 3,50 € each (hub#4437).
    assert business.price_per("100.000", "ud", language="es") == "100 ud"
    assert business.price_per("1500", "ud", language="en") == "1,500 ud"
    assert business.per_unit_price("3,50\xa0€", "100", "ud", language="es") == "3,50\xa0€ / 100 ud"


@pytest.mark.parametrize(
    ("price_quantity", "unit", "language", "name"),
    [
        (Decimal("100.000"), "ud", "es", "Tornillo (100 ud)"),
        ("0.5", "kg", "es", "Tornillo (0,5 kg)"),
        ("1500", "g", "en", "Tornillo (1,500 g)"),
    ],
)
def test_an_item_priced_for_more_than_one_unit_is_named_with_that_quantity(price_quantity, unit, language, name):
    # How an invoice line names it, so that its quantity counts those units and its price is theirs.
    assert business.name_per_quantity("Tornillo", Decimal(price_quantity), unit, language=language) == name


@pytest.mark.parametrize(
    ("percent", "language", "text"),
    [
        ("21.00", "es", "21\xa0%"),
        ("21.00", "en", "21%"),
        ("20", "es-es", "20\xa0%"),
        ("100.00", "en", "100%"),
        ("5.20", "es", "5,2\xa0%"),
        ("0.62", "en", "0.62%"),
        ("0.00", "es", "0\xa0%"),
    ],
)
def test_a_percentage_is_written_as_the_browser_writes_it(percent, language, text):
    assert business.percent_text(Decimal(percent), language=language) == text


def test_a_percentage_is_written_in_the_active_language_by_default():
    with translation.override("en"):
        assert business.percent_text(Decimal("5.20")) == "5.2%"
    with translation.override("es"):
        assert business.percent_text(Decimal("5.20")) == "5,2\xa0%"


@pytest.mark.parametrize(
    ("quantity", "language", "text"),
    [
        ("2", "es", "2"),
        ("10.000", "en", "10"),
        ("100", "es", "100"),
        ("0.532", "es", "0,532"),
        ("0.5", "en", "0.5"),
        ("0.0005", "en", "0.0005"),
        ("1500.25", "es", "1.500,25"),
        ("1500.25", "en", "1,500.25"),
    ],
)
def test_a_quantity_is_written_as_the_screens_write_one(quantity, language, text):
    """Every decimal it carries and none it does not need («0,532 kg», never «0,53» nor «2,000»), as ``formatQuantity``
    (@erplora/ui) and the browser write it."""
    assert business.quantity_text(Decimal(quantity), language=language) == text


def test_a_quantity_is_written_in_the_active_language_by_default():
    with translation.override("es"):
        assert business.quantity_text(Decimal("0.5")) == "0,5"


@pytest.mark.parametrize(
    ("quantity", "unit", "language", "text"),
    [
        ("0.250", "kg", "es", "0,25 kg"),
        ("-0.250", "kg", "en", "-0.25 kg"),
        ("1500", "g", "es", "1.500 g"),
        ("2.000", "ud", "es", "2"),
        ("2.000", "", "en", "2"),
    ],
)
def test_a_quantity_says_its_unit_unless_it_counts_units(quantity, unit, language, text):
    # As quantityWithUnit of @erplora/ui writes it in the browser: «0,25 kg», and a count of units bare.
    assert business.quantity_with_unit(Decimal(quantity), unit, language=language) == text


@pytest.mark.parametrize(
    ("at", "language", "text"),
    [
        (dt.time(20, 0), "en", "8:00 PM"),
        (dt.time(9, 5), "en", "9:05 AM"),
        (dt.time(0, 30), "en", "12:30 AM"),
        (dt.time(20, 0), "es", "20:00"),
        (dt.time(9, 5), "es", "9:05"),
        (dt.time(20, 0, 41), "es-es", "20:00"),
    ],
)
def test_a_time_of_day_is_written_as_the_screens_write_one(at, language, text):
    """The short time of the person's language, as ``formatTimeOfDay`` (@erplora/ui) writes it beside the sentence:
    12 hours in English and 24 in Spanish, never the seconds."""
    assert business.time_text(at, language=language) == text


def test_a_time_of_day_is_written_in_the_active_language_by_default():
    with translation.override("en"):
        assert business.time_text(dt.time(13, 30)) == "1:30 PM"
    with translation.override("es"):
        assert business.time_text(dt.time(13, 30)) == "13:30"
