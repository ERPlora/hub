"""``show``, what a block's code calls to hand back its results, each one a typed output the Hub draws."""

import base64
import io
import mimetypes
from pathlib import Path

import pandas as pd

from runner.jsonable import jsonable

FIGURE_FORMATS = ("currency", "number", "percent")
CHART_KINDS = ("line", "bar", "list")


def one_of(name: str, value: str, choices: tuple[str, ...]) -> str:
    if value not in choices:
        raise ValueError(f"{name} must be one of {', '.join(choices)}, not {value!r}")
    return value


def number(value) -> float | None:
    converted = jsonable(value)
    return None if converted is None else float(converted)


def column_name(name) -> str:
    """A grouped column, such as ``("total", "sum")``, becomes ``"total sum"``, and the index's ``("staff", "")``,
    ``"staff"``."""
    if isinstance(name, tuple):
        return " ".join(str(part) for part in name if str(part))
    return str(name)


def column_formats(formats: dict, names: list[str]) -> dict[str, str]:
    marked = {column_name(name): one_of("format", value, FIGURE_FORMATS) for name, value in formats.items()}
    for name in marked:
        if name not in names:
            raise ValueError(f"formats names {name!r}, a column the table does not have: {', '.join(names)}")
    return marked


def as_frame(data, columns) -> pd.DataFrame:
    if isinstance(data, pd.Series):
        # A Series's index is its labels, whatever they are (9 and 13 o'clock too), unless it is the default one.
        frame = data.to_frame()
        default = data.index.equals(pd.RangeIndex(len(data))) and data.index.name is None
        return frame if default else frame.reset_index()
    frame = data if isinstance(data, pd.DataFrame) else pd.DataFrame(data, columns=columns)
    # A table's row numbers (the default index, or what filtering and sorting leave of it: whole numbers without a
    # name) are no data; any other index (what a groupby leaves) is.
    return frame if row_numbers(frame.index) else frame.reset_index()


def row_numbers(index: pd.Index) -> bool:
    return all(name is None for name in index.names) and pd.api.types.is_integer_dtype(index.dtype)


def as_series(data) -> pd.Series:
    if isinstance(data, pd.DataFrame):
        raise TypeError("a chart takes one Series (or a mapping of label to value): pick a column of the DataFrame")
    return data if isinstance(data, pd.Series) else pd.Series(data)


def media_type_of(name: str) -> str:
    return mimetypes.guess_type(name)[0] or "application/octet-stream"


def encoded(content: bytes) -> str:
    return base64.b64encode(content).decode("ascii")


class Show:
    def __init__(self) -> None:
        self.outputs: list[dict] = []

    def text(self, text) -> None:
        self.outputs.append({"type": "text", "text": str(text)})

    def figure(self, label, value, format="number") -> None:
        self.outputs.append({
            "type": "figure", "label": str(label), "value": number(value),
            "format": one_of("format", format, FIGURE_FORMATS),
        })

    def table(self, data, columns=None, formats=None) -> None:
        """``formats`` marks the columns that hold amounts or percentages, by name, with the formats of a figure."""
        frame = as_frame(data, columns)
        names = [column_name(name) for name in frame.columns]
        self.outputs.append({
            "type": "table",
            "columns": names,
            "rows": jsonable(frame.to_numpy(dtype=object).tolist()),
            "formats": column_formats(formats or {}, names),
        })

    def chart(self, data, kind="bar", title="", format="number") -> None:
        """``format`` says what its values are, with the formats of a figure."""
        kind = one_of("kind", kind, CHART_KINDS)
        series = as_series(data)
        self.outputs.append({
            "type": "chart", "kind": kind, "title": str(title),
            "labels": [str(jsonable(label)) for label in series.index],
            "values": [number(value) for value in series],
            "format": one_of("format", format, FIGURE_FORMATS),
        })

    def image(self, figure=None) -> None:
        """A matplotlib figure, by default the current one, as a PNG; the figure is closed."""
        # Imported here: matplotlib is slow to load, and only the blocks that draw need it.
        import matplotlib.pyplot as plt

        figure = plt.gcf() if figure is None else figure
        buffer = io.BytesIO()
        figure.savefig(buffer, format="png", bbox_inches="tight")
        plt.close(figure)
        self.outputs.append({"type": "image", "media_type": "image/png", "data": encoded(buffer.getvalue())})

    def file(self, name, content=None, media_type=None) -> None:
        """``content`` as bytes or text; without it, the file ``name`` the block wrote."""
        if content is None:
            content = Path(name).read_bytes()
        elif isinstance(content, str):
            content = content.encode("utf-8")
        name = Path(name).name
        self.outputs.append({
            "type": "file", "name": name, "media_type": media_type or media_type_of(name),
            "data": encoded(bytes(content)),
        })
