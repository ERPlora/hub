"""Turns what a block hands to ``show`` (numpy and pandas values included) into values strict JSON can carry."""

import math
from datetime import date, datetime, time
from decimal import Decimal

import numpy as np
import pandas as pd


def jsonable(value):
    """``value`` with every container converted: missing and infinite numbers become null, dates ISO text."""
    if isinstance(value, dict):
        return {str(jsonable(key)): jsonable(item) for key, item in value.items()}
    if isinstance(value, (list, tuple, np.ndarray, pd.Series, pd.Index)):
        return [jsonable(item) for item in list(value)]
    return scalar(value)


def scalar(value):
    value = native(value)
    if value is None or isinstance(value, (bool, int, str)):
        return value
    if missing(value):
        return None
    if isinstance(value, (float, Decimal)):
        number = float(value)
        return number if math.isfinite(number) else None
    return text_of(value)


def native(value):
    """numpy's numbers as Python's; its dates and durations are left to pandas, which reads every unit of them."""
    if isinstance(value, np.generic) and not isinstance(value, (np.datetime64, np.timedelta64)):
        return value.item()
    return value


def text_of(value) -> str:
    if isinstance(value, np.timedelta64):
        return str(pd.Timedelta(value))
    if isinstance(value, (datetime, np.datetime64)):
        return moment(pd.Timestamp(value))
    if isinstance(value, (date, time)):
        return value.isoformat()
    return str(value)


def missing(value) -> bool:
    if value is pd.NA or value is pd.NaT:
        return True
    if isinstance(value, (np.datetime64, np.timedelta64)):
        return bool(np.isnat(value))
    return isinstance(value, (float, Decimal)) and math.isnan(value)


def moment(stamp: pd.Timestamp) -> str:
    """A naive midnight is a date, as pandas prints it."""
    if stamp.tzinfo is None and stamp == stamp.normalize():
        return stamp.date().isoformat()
    return stamp.isoformat()
