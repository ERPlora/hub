"""What an export carries: the columns of its rows that the caller sees, and its text cells read back."""

from live.context import OperationContext
from live.list_files import FORMULA_STARTS
from live.sensitive import required_permission
from pydantic import BaseModel

_GUARDED = tuple(f"'{start}" for start in FORMULA_STARTS)


def visible_columns(ctx: OperationContext, row: type[BaseModel]) -> list[str]:
    """The fields of ``row``, the schema of an export's rows, in their order, without those marked with a data
    permission ``ctx`` lacks (``live.sensitive``): a file never carries what its screen would give empty."""
    return [name for name, field in row.model_fields.items() if ctx.has(required_permission(field))]


def typed_cell(text: str) -> str:
    """A cell of an exported file as it was typed: without the apostrophe ``live.list_files.text_cell`` puts in front of
    what a spreadsheet would run."""
    return text[1:] if text.startswith(_GUARDED) else text
