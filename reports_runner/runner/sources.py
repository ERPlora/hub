"""The block's ``data``: each source the Hub sent, read from its CSV file into a pandas DataFrame."""

import json
from pathlib import Path

import pandas as pd

#: An ISO 8601 date, optionally with a time and a UTC offset: what a column must hold, in every value, to be dates.
ISO_MOMENT = r"\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?"


def load(sources: dict[str, Path]) -> dict[str, pd.DataFrame]:
    """Every source by its name; ValueError names the one that cannot be read."""
    data = {}
    for name, path in sources.items():
        try:
            data[name] = read(Path(path))
        except (ValueError, OSError) as error:
            raise ValueError(f"the source {name!r} cannot be read: {error}") from error
    return data


def read(path: Path) -> pd.DataFrame:
    if path.stat().st_size == 0:
        return pd.DataFrame()
    frame = pd.read_csv(path)
    for name in frame.columns:
        frame[name] = as_containers(as_moments(frame[name]))
    return frame


def as_containers(column: pd.Series) -> pd.Series:
    """CSV has no lists: the Hub writes a cell of several values (a product's categories) or of named fields as JSON. A
    column whose every value is a JSON list or object becomes lists or dicts, so a block explodes or reads them."""
    values = column.dropna()
    if values.empty or not pd.api.types.is_string_dtype(values) or not values.str.match(r"[\[{]").all():
        return column
    try:
        return column.map(json.loads, na_action="ignore")
    except ValueError:
        return column


def as_moments(column: pd.Series) -> pd.Series:
    """CSV has no dates: a column whose every value is an ISO date or datetime becomes datetimes, so a block can
    group by day or hour. Mixed UTC offsets have no single time zone to keep, and stay text."""
    values = column.dropna()
    if values.empty or not pd.api.types.is_string_dtype(values):
        return column
    if not values.astype(str).str.fullmatch(ISO_MOMENT).all():
        return column
    try:
        return pd.to_datetime(column, format="ISO8601")
    except ValueError:
        return column
