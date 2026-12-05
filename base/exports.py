"""What a CSV export carries: the columns of its rows that the caller sees, and cells no spreadsheet runs."""

from live.context import OperationContext
from live.sensitive import required_permission
from pydantic import BaseModel

#: What a spreadsheet runs as a formula when a cell starts with it (OWASP «CSV injection»).
FORMULA_STARTS = ("=", "+", "-", "@", "\t", "\r")
#: Excel reads a CSV as UTF-8 only when it starts with this mark.
BOM = "﻿"


def visible_columns(ctx: OperationContext, row: type[BaseModel]) -> list[str]:
    """The fields of ``row``, the schema of an export's rows, in their order, without those marked with a data
    permission ``ctx`` lacks (``live.sensitive``): a file never carries what its screen would give empty."""
    return [name for name, field in row.model_fields.items() if ctx.has(required_permission(field))]


def text_cell(text: str) -> str:
    """A text cell of a CSV, with an apostrophe in front of what a spreadsheet would run. Only text: a figure (a stock
    of -3) is written as it is."""
    return f"'{text}" if text.startswith(FORMULA_STARTS) else text
