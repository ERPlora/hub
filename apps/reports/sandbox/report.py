"""What a report block's code works with, as ``report``: the rows of its sources, today and the time zone of the
business, and the pieces it gives back (a sentence, figures, a table, a line, bar or bar-list chart, a PNG image and a
file), kept as plain JSON whatever they were calculated with: pandas' frames, series and scalars, matplotlib's figures.

It runs in the isolated environment, beside the files the Hub writes in the session's folder, and in the notebook a
report is exported to. Only the standard library: pandas and matplotlib are recognised by their shape.
"""

import base64
import datetime as dt
import io
import json
import math
from pathlib import Path
from zoneinfo import ZoneInfo

#: Each piece given, in order.
pieces: list[dict] = []


def rows(source: str) -> list[dict]:
    """The rows of one of the block's sources, as the person who asks may read them."""
    return json.loads(Path(f"source-{source}.json").read_text(encoding="utf-8"))


def today() -> dt.date:
    """Today on the business's clock."""
    return dt.date.fromisoformat(_context()["today"])


def timezone() -> ZoneInfo:
    """The business's time zone."""
    return ZoneInfo(_context()["timezone"])


def sentence(text) -> None:
    pieces.append({"kind": "sentence", "text": str(text)})


def number(label, value, format="number") -> None:
    """A figure: ``format`` is ``money``, ``number`` or ``percent``."""
    pieces.append({"kind": "number", "label": str(label), "value": _number(value), "format": format})


def table(data, columns=None) -> None:
    """A table of rows: a frame (its named index, a column more) or a list of dicts, its columns in the order they
    come or as ``columns`` says."""
    if hasattr(data, "columns") and hasattr(data, "to_dict"):
        if any(name is not None for name in data.index.names):
            data = data.reset_index()
        data = data.to_dict(orient="records")
    records = list(data)
    names = list(columns) if columns is not None else list(dict.fromkeys(key for row in records for key in row))
    body = [[_cell(row.get(name)) for name in names] for row in records]
    pieces.append({"kind": "table", "columns": [str(name) for name in names], "rows": body})


def line(labels, series, description, format="number") -> None:
    """Values by label in lines: ``series`` maps each series' name to its values, one per label."""
    pieces.append(_chart("line", labels, series, description, format))


def bar(labels, series, description, format="number") -> None:
    """Values by label in bars, as :func:`line`."""
    pieces.append(_chart("bar", labels, series, description, format))


def bar_list(labels, values, description="", format="number") -> None:
    """A ranking: each label with its value and a bar."""
    items = [{"label": _label(label), "value": _number(value)} for label, value in zip(labels, values, strict=True)]
    pieces.append({"kind": "bar_list", "items": items, "description": str(description), "format": format})


def image(picture, description) -> None:
    """A chart no other piece paints (a pie, a scatter): a matplotlib figure, or its PNG."""
    if hasattr(picture, "savefig"):
        buffer = io.BytesIO()
        picture.savefig(buffer, format="png")
        picture = buffer.getvalue()
    pieces.append({"kind": "image", "png": base64.b64encode(picture).decode(), "description": str(description)})


def file(name, content, mime="application/octet-stream") -> None:
    """A file to download: its name, its bytes (a text is written in UTF-8) and its type."""
    data = content.encode() if isinstance(content, str) else bytes(content)
    pieces.append({"kind": "file", "name": str(name), "mime": str(mime), "content": base64.b64encode(data).decode()})


def _context() -> dict:
    return json.loads(Path("context.json").read_text(encoding="utf-8"))


def _chart(kind, labels, series, description, format) -> dict:
    labels = [_label(label) for label in labels]
    every = [{"label": str(name), "values": [_number(value) for value in values]} for name, values in series.items()]
    return {"kind": kind, "labels": labels, "series": every, "description": str(description), "format": format}


def _plain(value):
    """A numpy scalar as Python's."""
    return value.item() if hasattr(value, "item") else value


def _number(value):
    value = _plain(value)
    if value is None or isinstance(value, bool) or not isinstance(value, int | float):
        return None
    return value if math.isfinite(value) else None


def _label(value) -> str:
    value = _plain(value)
    return value.isoformat() if hasattr(value, "isoformat") else str(value)


def _cell(value):
    value = _plain(value)
    if value is None or isinstance(value, bool | int | str):
        return value
    if isinstance(value, float):
        return value if math.isfinite(value) else None
    return value.isoformat() if hasattr(value, "isoformat") else str(value)
