"""A block's CSV: its table or, without one, the data of its chart, as its last calculation gave them (a figure with a
decimal point, a day as ``2026-11-30``) so that any spreadsheet reads it. Whoever saves the file writes the mark Excel
needs."""

import csv
import io
import json
from typing import Any

from django.utils import translation
from live.list_files import text_cell

from apps.reports import exporting

CONTENT_TYPE = "text/csv"


def block_csv(block: dict[str, Any], language: str) -> str | None:
    """The CSV of ``block``; ``None`` when its calculation has neither a table nor a chart."""
    data = exporting.data_outputs(exporting.outputs(block))
    tables = [output for output in data if output["type"] == "table"]
    if not data:
        return None
    with translation.override(language):
        columns, rows = exporting.as_table((tables or data)[0])
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow([text_cell(str(column)) for column in columns])
    writer.writerows([_cell(value) for value in row] for row in rows)
    return buffer.getvalue()


def _cell(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, int | float):
        return str(value)
    if isinstance(value, str):
        return text_cell(value)
    return json.dumps(value, ensure_ascii=False)
