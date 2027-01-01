"""``base.exports``: the columns of an export, read from the schema of its rows, without the ones marked with a data
permission the caller lacks, so a CSV never carries what its screen would show empty (BASE-F119); and the text
cells of an exported file, read back as they were typed."""

import pytest
from live.context import OperationContext
from live.list_files import text_cell
from pydantic import BaseModel, Field

from base.exports import typed_cell, visible_columns
from base.sensitive import COSTS, VIEW_COSTS
from base.tenancy.tests.business import A


class LineRow(BaseModel):
    name: str
    cost: str = Field(json_schema_extra=COSTS)
    stock: str


def caller(*permissions: str) -> OperationContext:
    return OperationContext(scope=A, actor="tester", permissions=frozenset(permissions))


def test_a_column_marked_with_a_permission_the_caller_lacks_is_left_out_and_the_rest_keep_their_order():
    assert visible_columns(caller(), LineRow) == ["name", "stock"]


def test_with_the_permission_every_column_in_its_order():
    assert visible_columns(caller(VIEW_COSTS), LineRow) == ["name", "cost", "stock"]



@pytest.mark.parametrize("start", ["=", "+", "-", "@", "\t", "\r"])
def test_a_cell_written_so_that_a_spreadsheet_does_not_run_it_is_read_back_as_it_was(start):
    written = text_cell(f"{start}1+1")
    assert written.startswith("'")
    assert typed_cell(written) == f"{start}1+1"


@pytest.mark.parametrize("text", ["", "'", "Ana", "=1", "'Ndrangheta", "''=1"])
def test_any_other_cell_is_read_as_it_is(text):
    assert typed_cell(text) == text
