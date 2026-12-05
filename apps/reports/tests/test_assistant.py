"""What the assistant is told in the notebook: the tools the page offers it (how to write a block, and the data
this person may use, with their columns and filters), and what it hears of each calculation."""

import datetime as dt
import json
import uuid

import pytest
from live.context import OperationContext

from apps.reports import assistant
from apps.reports.models import Report
from base.schemas.assistant import AssistantPageToolIn

from .conftest import HUB_DB, A, ctx_for

pytestmark = HUB_DB


def tools(ctx=None, report=None) -> dict[str, dict]:
    return {tool["name"]: tool for tool in assistant.tools(ctx or ctx_for(), report)}


def keys(tool: dict) -> dict[str, str]:
    """Each source the tool takes, by its key, with what it tells of it."""
    source = tool["parameters"]["$defs"]["SourceIn"]["properties"]["key"]
    return {choice["const"]: choice["description"] for choice in source["oneOf"]}


# The tools


def test_the_notebook_offers_the_page_its_three_tools_as_the_assistants_turn_takes_them():
    offered = tools()
    assert list(offered) == ["run_block", "read_block", "cannot_answer"]
    for tool in offered.values():
        AssistantPageToolIn.model_validate(tool)


def test_run_block_leaves_room_for_the_block_being_changed_within_the_turns_limit_for_a_tool():
    report = Report.objects.create(
        sources=[{"key": "sales", "params": {"payment_method_name": "Card", "status": "completed"}}], period="today"
    )
    description = tools(report=report)["run_block"]["description"]
    limit = next(rule.max_length for rule in AssistantPageToolIn.model_fields["description"].metadata if hasattr(rule, "max_length"))
    assert len(description) + assistant.ROOM_FOR_THE_PAGE <= limit


def test_every_request_of_the_notebook_is_a_block_never_an_answer_in_words_or_from_another_tool():
    description = tools()["run_block"]["description"]
    assert "Every request" in description and "even when another of your tools could answer it" in description
    assert "never answer it with text alone" in description


def test_a_block_is_changed_after_reading_its_code_keeping_what_the_change_does_not_touch():
    description = tools()["run_block"]["description"]
    assert "read_block" in description and "keep" in description
    read = tools()["read_block"]
    assert read["parameters"]["required"] == ["block_id"]
    assert "code" in read["description"] and "request" in read["description"]


def test_the_code_writes_its_texts_in_the_businesss_language_with_its_amounts_as_that_language_writes_them():
    description = tools()["run_block"]["description"]
    assert '`language`' in description and '`currency`' in description
    assert "1.234,50 €" in description
    for said in ("business_day", "completed", "row numbers"):
        assert said in description, said


def test_run_block_tells_how_a_block_is_written():
    description = tools()["run_block"]["description"]
    for said in ('data["', "params", "show.text", "show.figure", "show.table", "show.chart", "show.image", "show.file"):
        assert said in description, said
    assert "EUR" in description
    assert "date_from" in description and "today" in description


def test_run_block_says_the_code_has_no_network_and_a_percent_is_21_for_21_percent():
    description = tools()["run_block"]["description"]
    assert "no network" in description and "only with `data` and `params`" in description
    assert "21 for 21 %, never 0.21" in description


def test_run_block_takes_the_words_the_sources_and_the_code_and_never_a_title_for_the_model():
    parameters = tools()["run_block"]["parameters"]
    assert set(parameters["required"]) == {"request", "sources", "code"}
    # No «title» key, which pydantic writes from each name and the model never needs.
    assert "title" not in parameters["properties"]["request"]


def test_each_source_is_told_with_the_columns_and_the_filters_this_person_has():
    told = keys(tools()["run_block"])
    assert list(told) == ["sales", "sale_lines", "products", "customers", "invoices", "cash_sessions"]
    assert "total_spent (amount)" in told["customers"] and "is_active" in told["customers"]
    assert "created_at (date and time)" in told["sales"] and "status" in told["sales"]
    assert "cost (amount)" in told["products"]
    seller = OperationContext(scope=A, actor="x", permissions=frozenset({"reports.manage", "inventory.view_product"}))
    only = keys(tools(seller)["run_block"])
    assert list(only) == ["products"] and "cost" not in only["products"]


def test_the_lines_of_the_sales_are_told_as_the_source_of_what_sells_most_and_least_of_each_product():
    told = keys(tools()["run_block"])
    lines = told["sale_lines"]
    assert "product" in lines and "sells the most" in lines and "the least" in lines
    for column in ("name (text)", "quantity (number)", "line_total (amount)", "category_id (id)"):
        assert column in lines, column
    assert "the report's period sets its dates" in lines
    assert "sells the most" not in told["sales"] and "sells the most" not in told["products"]


def test_the_notebooks_data_and_period_are_told_when_it_has_them():
    report = Report.objects.create(
        sources=[{"key": "sales", "params": {"status": "completed"}}],
        period="custom",
        period_from=dt.date(2026, 11, 1),
        period_to=dt.date(2026, 11, 30),
    )
    description = tools(report=report)["run_block"]["description"]
    assert '"sales"' in description and '"status": "completed"' in description
    assert "2026-11-01" in description and "2026-11-30" in description
    assert "apply on their own to every block that reads them" in description


def test_cannot_answer_takes_the_request_it_cannot_answer():
    tool = tools()["cannot_answer"]
    assert tool["parameters"]["required"] == ["request"]


# What the assistant hears of a calculation

BLOCK_ID = uuid.uuid7()


def block(**result) -> dict:
    return {"id": BLOCK_ID, "result": {"status": "done", "outputs": [], "stdout": "", "error": None, **result}}


def heard(**result) -> dict:
    return json.loads(assistant.told(block(**result)))


def test_a_good_calculation_is_heard_as_its_outputs_without_their_files():
    outputs = [
        {"type": "text", "text": "You sold €1,250.50."},
        {"type": "figure", "label": "Sales", "value": 1250.5, "format": "currency"},
        {"type": "table", "columns": ["Day", "Sales"], "rows": [[day, day * 10] for day in range(1, 31)]},
        {"type": "chart", "kind": "line", "title": "By day", "labels": ["1", "2"], "values": [1.0, 2.0]},
        {"type": "image", "media_type": "image/png", "data": "iVBOR" * 1000},
    ]
    told = heard(outputs=outputs)
    assert (told["ok"], told["block_id"]) == (True, str(BLOCK_ID))
    text, figure, table, chart, image = told["outputs"]
    assert text["text"] == "You sold €1,250.50." and figure["value"] == 1250.5
    assert (len(table["rows"]), table["row_count"]) == (assistant.TOLD_ROWS, 30)
    assert chart["values"] == [1.0, 2.0]
    assert image == {"type": "image", "media_type": "image/png"}


def test_a_failed_code_is_heard_with_its_traceback_and_what_to_do():
    told = heard(status="failed", error={"code": "code_error", "message": "KeyError: 'total'", "traceback": "x" * 9000})
    assert (told["ok"], told["error"]["kind"], told["error"]["message"]) == (False, "code_error", "KeyError: 'total'")
    assert len(told["error"]["traceback"]) <= assistant.TOLD_TRACEBACK
    assert str(BLOCK_ID) in told["next"]


@pytest.mark.parametrize("code", ["source_forbidden", "source_unavailable", "source_too_large", "runner_unavailable"])
def test_what_the_code_cannot_fix_is_heard_as_something_to_tell_the_person(code):
    told = heard(status="failed", error={"code": code, "message": "You cannot see the sales.", "traceback": ""})
    assert (told["ok"], told["error"]["code"], told["error"]["message"]) == (False, code, "You cannot see the sales.")
    assert "Do not call run_block again" in told["next"]


def test_no_data_is_heard_as_such():
    told = heard(status="empty")
    assert (told["ok"], told["empty"]) == (True, True)


def test_what_is_heard_never_passes_the_turns_limit():
    outputs = [{"type": "text", "text": "x" * 6000}] * 5
    assert len(assistant.told(block(outputs=outputs))) <= assistant.MAX_TOLD
