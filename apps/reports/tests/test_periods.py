"""A report's period as the days it covers: relative periods follow the day it is calculated, on the business's
clock, and the week starts on Monday."""

import datetime as dt

import pytest
from django.utils import translation

from apps.reports import periods

# A Wednesday.
TODAY = dt.date(2026, 12, 2)


def days(start: str, end: str) -> tuple[dt.date, dt.date]:
    return dt.date.fromisoformat(start), dt.date.fromisoformat(end)


@pytest.mark.parametrize(
    ("period", "expected"),
    [
        ("today", days("2026-12-02", "2026-12-02")),
        ("yesterday", days("2026-12-01", "2026-12-01")),
        ("last_7_days", days("2026-11-26", "2026-12-02")),
        ("last_30_days", days("2026-11-03", "2026-12-02")),
        ("this_week", days("2026-11-30", "2026-12-02")),
        ("last_week", days("2026-11-23", "2026-11-29")),
        ("this_month", days("2026-12-01", "2026-12-02")),
        ("last_month", days("2026-11-01", "2026-11-30")),
        ("this_year", days("2026-01-01", "2026-12-02")),
        ("last_year", days("2025-01-01", "2025-12-31")),
    ],
)
def test_a_relative_period_is_the_days_it_names_up_to_today(period, expected):
    assert periods.resolve(period, None, None, today=TODAY) == expected


def test_last_month_in_january_is_december_of_the_year_before():
    assert periods.resolve("last_month", None, None, today=dt.date(2027, 1, 15)) == days("2026-12-01", "2026-12-31")


def test_a_custom_period_is_its_own_days_and_no_period_is_the_whole_time():
    start, end = days("2026-10-05", "2026-10-11")
    assert periods.resolve("custom", start, end, today=TODAY) == (start, end)
    assert periods.resolve("", None, None, today=TODAY) == (None, None)


def test_today_is_the_businesss_day_not_the_servers(monkeypatch):
    # 23:30 in UTC on the 1st is already the 2nd in Madrid in winter (UTC+1).
    monkeypatch.setattr(periods, "now", lambda: dt.datetime(2026, 12, 1, 23, 30, tzinfo=dt.UTC))
    assert periods.today(zone=dt.timezone(dt.timedelta(hours=1))) == dt.date(2026, 12, 2)


@pytest.mark.parametrize(
    ("language", "start", "end", "expected"),
    [
        ("es", "2026-12-25", "2026-12-25", "el 25 de diciembre de 2026"),
        ("es", "2026-01-01", "2026-12-25", "entre el 1 de enero y el 25 de diciembre de 2026"),
        ("es", "2025-12-01", "2026-01-05", "entre el 1 de diciembre de 2025 y el 5 de enero de 2026"),
        ("en", "2026-12-25", "2026-12-25", "on December 25, 2026"),
        ("en", "2026-01-01", "2026-12-25", "between January 1 and December 25, 2026"),
        ("en", "2025-12-01", "2026-01-05", "between December 1, 2025 and January 5, 2026"),
    ],
)
def test_a_sentence_names_the_period_in_the_businesss_words_with_its_own_preposition(language, start, end, expected):
    """«Durante 1 de enero – 25 de diciembre de 2026 se vendieron…»: the label of a title does not fit in a sentence."""
    with translation.override("en" if language == "es" else "es"):
        assert periods.in_words(*days(start, end), language) == expected


def test_the_whole_time_has_no_words_for_a_sentence():
    assert periods.in_words(None, None, "es") is None


MONTH_ES = "entre el 1 de diciembre y el 29 de diciembre de 2026"
DAY_ES = "el 29 de diciembre de 2026"
YEAR_ES = "entre el 1 de enero y el 25 de diciembre de 2026"
MONTH_EN = "between December 1 and December 29, 2026"
DAY_EN = "on December 29, 2026"


@pytest.mark.parametrize(
    ("period", "written", "read"),
    [
        (
            MONTH_ES,
            f"Entre {MONTH_ES} se han vendido 257,20 € en 21 ventas; la semana con más ventas es la del 28 de diciembre de 2026.",
            f"E{MONTH_ES[1:]} se han vendido 257,20 € en 21 ventas; la semana con más ventas es la del 28 de diciembre de 2026.",
        ),
        (YEAR_ES, f"Durante {YEAR_ES} se vendieron 2 líneas.", f"E{YEAR_ES[1:]} se vendieron 2 líneas."),
        (YEAR_ES, f"Se cobró 1 venta al cliente Lucía en {YEAR_ES}.", f"Se cobró 1 venta al cliente Lucía {YEAR_ES}."),
        (MONTH_ES, f"Se vendió 1 café durante {MONTH_ES}.", f"Se vendió 1 café {MONTH_ES}."),
        (MONTH_ES, f"Las ventas del {MONTH_ES} suman 27,00 €.", f"Las ventas {MONTH_ES} suman 27,00 €."),
        (MONTH_ES, f"Durante el {MONTH_ES} hubo 3 ventas.", f"E{MONTH_ES[1:]} hubo 3 ventas."),
        (MONTH_ES, f"Hubo 3 ventas. En {MONTH_ES} cerró 2 días.", f"Hubo 3 ventas. E{MONTH_ES[1:]} cerró 2 días."),
        (MONTH_ES, f"Entre E{MONTH_ES[1:]} hubo 3 ventas.", f"E{MONTH_ES[1:]} hubo 3 ventas."),
        # The same code, run again with a single day.
        (DAY_ES, f"Entre {DAY_ES} se han vendido 257,20 €.", f"E{DAY_ES[1:]} se han vendido 257,20 €."),
        (DAY_ES, f"En {DAY_ES} hubo 3 ventas.", f"E{DAY_ES[1:]} hubo 3 ventas."),
        (DAY_ES, f"Hubo 3 ventas durante el {DAY_ES}.", f"Hubo 3 ventas durante {DAY_ES}."),
        (DAY_ES, f"Las ventas del {DAY_ES} suman 27,00 €.", "Las ventas del 29 de diciembre de 2026 suman 27,00 €."),
        (DAY_ES, f"Las ventas de {DAY_ES} suman 27,00 €.", "Las ventas del 29 de diciembre de 2026 suman 27,00 €."),
        (MONTH_EN, f"Between {MONTH_EN}, 21 sales were made.", f"B{MONTH_EN[1:]}, 21 sales were made."),
        (MONTH_EN, f"21 sales were made during {MONTH_EN}.", f"21 sales were made {MONTH_EN}."),
        (DAY_EN, f"On {DAY_EN}, 21 sales were made.", f"O{DAY_EN[1:]}, 21 sales were made."),
        (DAY_EN, f"In {DAY_EN}, 21 sales were made.", f"O{DAY_EN[1:]}, 21 sales were made."),
        (DAY_EN, f"21 sales were made on {DAY_EN}.", f"21 sales were made {DAY_EN}."),
        (MONTH_ES, f"A lo largo de {MONTH_ES} hubo 3 ventas.", f"E{MONTH_ES[1:]} hubo 3 ventas."),
        (MONTH_ES, f"Hubo 3 ventas a lo largo del {MONTH_ES}.", f"Hubo 3 ventas {MONTH_ES}."),
        (MONTH_ES, f"Desde {MONTH_ES} hubo 3 ventas.", f"E{MONTH_ES[1:]} hubo 3 ventas."),
        (MONTH_EN, f"On {MONTH_EN}, 21 sales were made.", f"B{MONTH_EN[1:]}, 21 sales were made."),
        (MONTH_ES, f"Ventas: Entre {MONTH_ES} hubo 3.", f"Ventas: E{MONTH_ES[1:]} hubo 3."),
        (MONTH_ES, f"**Entre {MONTH_ES}** hubo 3 ventas.", f"**E{MONTH_ES[1:]}** hubo 3 ventas."),
        (MONTH_ES, f"Hubo 3 ventas (Entre {MONTH_ES}).", f"Hubo 3 ventas (E{MONTH_ES[1:]})."),
    ],
)
def test_a_sentence_that_puts_a_preposition_before_the_periods_own_is_read_with_one(period, written, read):
    assert periods.with_one_preposition(written, period) == read


@pytest.mark.parametrize(
    ("period", "sentence"),
    [
        (MONTH_ES, f"Se hicieron 21 ventas por 257,20 € {MONTH_ES}."),
        (MONTH_ES, f"E{MONTH_ES[1:]} se vendieron 21."),
        (MONTH_ES, f"Se vendieron 3 raciones de Entre Entre {MONTH_ES}."),
        (MONTH_ES, f"Entre Entre {MONTH_ES} vendió 21 raciones."),
        (MONTH_ES, "El cliente Entre Entre compró 3 veces."),
        (MONTH_ES, f"Se vendieron 3 de Pan, Entre {MONTH_ES}."),
        (MONTH_ES, f"Se vendieron 3 raciones de Pan {MONTH_ES}."),
        (DAY_ES, f"Durante {DAY_ES} se vendieron 21."),
        (DAY_ES, f"Hay 3 facturas que vencen entre {DAY_ES} y el 5 de enero de 2027."),
        (DAY_EN, f"21 sales were made {DAY_EN}."),
        (MONTH_EN, f"3 On On were sold {MONTH_EN}."),
        # The word before belongs to the verb.
        (DAY_EN, f"3 employees clocked in {DAY_EN}."),
        (MONTH_EN, f"21 guests checked in {MONTH_EN}."),
        (DAY_EN, f"The 21 orders paid for {DAY_EN} add up to €257.20."),
        (MONTH_EN, f"The till was turned on {MONTH_EN}."),
        (None, "Entre entre todos se vendieron 21."),
    ],
)
def test_a_sentence_well_written_and_the_businesss_own_names_stay_as_they_are(period, sentence):
    assert periods.with_one_preposition(sentence, period) == sentence
