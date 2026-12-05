import json
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal

import numpy as np
import pandas as pd
import pytest

from runner.jsonable import jsonable


@pytest.mark.parametrize(
    "value, expected",
    [
        (None, None),
        (True, True),
        (7, 7),
        ("café", "café"),
        (2.5, 2.5),
        (np.int64(18639), 18639),
        (np.float32(0.5), 0.5),
        (np.bool_(False), False),
        (Decimal("12.30"), 12.3),
    ],
    ids=["none", "bool", "int", "str", "float", "int64", "float32", "numpy-bool", "decimal"],
)
def test_plain_values_and_numbers_become_their_json_value(value, expected):
    converted = jsonable(value)

    assert converted == expected
    assert type(converted) is type(expected)


@pytest.mark.parametrize(
    "missing",
    [float("nan"), float("inf"), -float("inf"), np.nan, np.float64("nan"), Decimal("NaN"), pd.NA, pd.NaT,
     np.datetime64("NaT", "ns"), np.timedelta64("NaT", "ns"), None],
    ids=["nan", "inf", "-inf", "np.nan", "float64-nan", "decimal-nan", "pd.NA", "NaT", "datetime64-NaT",
         "timedelta64-NaT", "none"],
)
def test_missing_and_infinite_values_become_null(missing):
    assert jsonable(missing) is None


@pytest.mark.parametrize(
    "value, expected",
    [
        (pd.Timestamp("2026-11-01"), "2026-11-01"),
        (pd.Timestamp("2026-11-01 13:45:00"), "2026-11-01T13:45:00"),
        (np.datetime64("2026-11-02T00:00:00"), "2026-11-02"),
        (datetime(2026, 11, 1, 9, 30, tzinfo=timezone.utc), "2026-11-01T09:30:00+00:00"),
        (pd.Timestamp("2026-11-01", tz="Europe/Madrid"), "2026-11-01T00:00:00+01:00"),
        (date(2026, 11, 3), "2026-11-03"),
        (time(8, 15), "08:15:00"),
    ],
    ids=["midnight", "datetime", "datetime64", "aware", "aware-midnight", "date", "time"],
)
def test_dates_and_times_become_iso_text_a_naive_midnight_as_its_date(value, expected):
    assert jsonable(value) == expected


@pytest.mark.parametrize(
    "value, expected",
    [(pd.Timedelta(hours=1, minutes=30), "0 days 01:30:00"), (np.timedelta64(90, "m"), "0 days 01:30:00"),
     (timedelta(days=2), "2 days, 0:00:00"), (pd.Period("2026-11", freq="M"), "2026-11")],
    ids=["Timedelta", "timedelta64", "timedelta", "Period"],
)
def test_anything_else_becomes_its_text(value, expected):
    assert jsonable(value) == expected


def test_containers_convert_every_value_and_their_keys_become_text():
    value = {
        "rows": [(np.int64(1), np.nan), [pd.Timestamp("2026-11-01"), Decimal("2.50")]],
        np.int64(3): np.array([1.5, np.inf]),
        "series": pd.Series([1, None]),
    }

    converted = jsonable(value)

    assert converted == {"rows": [[1, None], ["2026-11-01", 2.5]], "3": [1.5, None], "series": [1.0, None]}
    assert json.loads(json.dumps(converted, allow_nan=False)) == converted
