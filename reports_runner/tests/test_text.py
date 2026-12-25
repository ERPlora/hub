import datetime as dt
from decimal import Decimal

import numpy as np
import pandas as pd
import pytest

from runner.text import Text

SPANISH = Text("es", "EUR")


def test_a_date_is_written_as_the_language_writes_it():
    assert SPANISH.date(dt.date(2026, 12, 1)) == "1 de diciembre de 2026"
    assert Text("en").date("2026-12-01") == "December 1, 2026"


@pytest.mark.parametrize("value", [dt.datetime(2026, 12, 1, 10, 15), pd.Timestamp("2026-12-01 10:15"), "2026-12-01T10:15:00"])
def test_a_moment_of_a_day_is_written_as_its_day(value):
    assert SPANISH.date(value) == "1 de diciembre de 2026"


@pytest.mark.parametrize("value", [None, 20261201, 45000])
def test_what_is_no_date_is_an_error_that_names_it(value):
    with pytest.raises(TypeError, match=repr(value)):
        SPANISH.date(value)


def test_a_date_in_no_calendar_is_an_error():
    with pytest.raises(ValueError):
        SPANISH.date("2026-13-01")


def test_a_range_of_days_is_written_as_the_language_joins_two_dates():
    assert SPANISH.date_range("2026-12-01", "2026-12-06") == "1–6 de diciembre de 2026"
    assert SPANISH.date_range(dt.date(2026, 11, 30), dt.date(2026, 12, 6)) == "30 de noviembre – 6 de diciembre de 2026"
    assert Text("en").date_range("2026-12-01", "2026-12-06") == "Dec 1 – 6, 2026"


def test_a_range_of_a_single_day_is_written_as_its_date():
    """A block names the report's period with ``date_range`` whatever it is, so a period of a day reads as that day."""
    assert SPANISH.date_range("2026-12-24", "2026-12-24") == "24 de diciembre de 2026"


def test_an_amount_is_written_in_the_business_s_currency_as_the_language_writes_it():
    assert SPANISH.amount(1234.5) == "1.234,50\xa0€"
    assert Text("en", "EUR").amount(1234.5) == "€1,234.50"
    assert SPANISH.amount(-5) == "-5,00\xa0€"


def test_an_amount_has_the_decimals_of_its_currency():
    assert Text("es", "JPY").amount(1234.5) == "1.234\xa0JPY"
    assert Text("en", "JPY").amount(1234.5) == "¥1,234"


@pytest.mark.parametrize("value", [Decimal("1234.50"), np.float64(1234.5), "1234.5"])
def test_an_amount_comes_as_any_number_of_the_data(value):
    assert SPANISH.amount(value) == "1.234,50\xa0€"
    assert SPANISH.amount(np.int64(5)) == "5,00\xa0€"


@pytest.mark.parametrize("missing", [float("nan"), np.float64("nan")])
def test_an_amount_that_is_missing_is_an_error(missing):
    with pytest.raises(ValueError, match="no number"):
        SPANISH.amount(missing)


def test_what_is_no_number_is_an_error_that_names_it():
    for not_a_number in (None, "ten"):
        with pytest.raises(TypeError, match=repr(not_a_number)):
            SPANISH.amount(not_a_number)


def test_an_amount_without_a_currency_is_an_error():
    with pytest.raises(ValueError, match="currency"):
        Text("es").amount(10)


def test_a_number_and_a_percentage_are_written_as_the_language_writes_them():
    assert (SPANISH.number(1234.5), SPANISH.percent(21.5)) == ("1.234,5", "21,5\xa0%")
    assert (Text("en").number(1234.5), Text("en").percent(21.5)) == ("1,234.5", "21.5%")


def test_a_number_that_a_calculation_leaves_with_float_noise_keeps_three_decimals_and_no_more():
    share = pd.Series([10.0]).sum() / pd.Series([30.0]).sum() * 100
    noise = pd.Series([0.1, 0.2]).sum()
    assert (SPANISH.percent(share), SPANISH.number(noise)) == ("33,333\xa0%", "0,3")
    assert (Text("en").percent(share), Text("en").number(noise)) == ("33.333%", "0.3")
    assert (SPANISH.number(pd.Series([1 / 3]).sum()), Text("en").number(Decimal("2.5"))) == ("0,333", "2.5")


def test_a_language_nobody_writes_in_is_english():
    assert Text("xx", "EUR").amount(10) == "€10.00"
    assert Text("", "EUR").date("2026-12-01") == "December 1, 2026"
