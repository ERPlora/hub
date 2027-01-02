"""What the assistant is told in the notebook: the tools the page offers it (how to write a block, and the data
this person may use, with their columns and filters), and what it hears of each calculation."""

import datetime as dt
import json
import uuid

import pytest
from live.context import OperationContext
from live.operations import registry

from apps.reports import assistant, periods, sources
from apps.reports.models import Report
from apps.reports.schemas import PeriodIn
from base.assistant import page_tools
from base.operation_description import description_of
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


def test_the_chat_asks_for_a_block_in_words_and_never_shows_how_it_is_calculated():
    description = tools()["run_block"]["description"]
    assert "The Hub calculates the block" in description and "block_id" in description
    assert "Never show, quote or describe code, programming languages, libraries" in description
    assert "even if the person asks" in description and "data[" not in description and "show." not in description


def test_the_notebook_offers_the_page_its_two_tools_as_the_assistants_turn_takes_them():
    offered = tools()
    assert list(offered) == ["run_block", "cannot_answer"]
    for tool in offered.values():
        AssistantPageToolIn.model_validate(tool)


def test_run_block_leaves_room_for_the_block_being_changed_within_the_turns_limit_for_a_tool():
    report = Report.objects.create(
        sources=[{"key": "sales", "params": {"payment_method_name": "Card", "status": "completed"}}], period="today"
    )
    description = tools(report=report)["run_block"]["description"]
    limit = next(rule.max_length for rule in AssistantPageToolIn.model_fields["description"].metadata if hasattr(rule, "max_length"))
    assert len(description) + assistant.ROOM_FOR_THE_PAGE <= limit


def test_a_notebook_opened_with_another_list_offers_it_by_the_name_its_list_gave_right_after_reports_own_sources():
    report = Report.objects.create(sources=[{"key": "inventory.category.list", "params": {}, "name": "Categories"}])
    offered = keys(tools(report=report)["run_block"])
    assert list(offered)[6] == "inventory.category.list"
    assert offered["inventory.category.list"].startswith("Categories; it has no dates of the period. Columns: ")


def test_a_list_the_notebook_was_not_opened_with_is_told_by_what_its_operation_says_without_its_columns():
    """Every list of the apps on is offered: told whole, the tool would weigh many turns; the code is written on the
    Hub's side with all its columns all the same."""
    told = keys(tools()["run_block"])
    assert told["expense.expense.list"] == description_of(registry["expense.expense.list"])
    assert told["inventory.category.list"] == description_of(registry["inventory.category.list"])
    appointments = description_of(registry["appointment.appointment.list"])
    assert told["appointment.appointment.list"] == f"{appointments} It needs in params: date_from (date)."


def test_every_request_of_the_notebook_is_a_block_never_an_answer_in_words_or_from_another_tool():
    description = tools()["run_block"]["description"]
    assert "Every request" in description and "even when another of your tools could answer it" in description
    assert "never answer it with text alone" in description


def test_a_change_keeps_the_block_s_title_and_data_and_a_new_title_comes_only_when_the_person_asks_for_one():
    run = tools()["run_block"]
    title = run["parameters"]["properties"]["title"]
    assert "title" not in run["parameters"]["required"] and "rename" in title["description"]
    assert "keeps its title, its data" in run["description"] and "only the change" in run["description"]


def test_a_new_block_is_titled_without_a_period_because_the_report_s_period_changes_for_every_block():
    """«Sales of this month» stayed the title of a block whose report was then set to «This year»: a block keeps its
    title when the period changes, so the title it starts with never names one."""
    run = tools()["run_block"]
    assert (
        "- `request`: what the block answers, in the person's words and language, as its title, without naming a "
        "period (this month, today, this year): the report's period, above the notebook, sets the dates of every "
        "block and the person changes it for all of them, so «Sales», never «Sales this month»."
    ) in run["description"]
    request = run["parameters"]["properties"]["request"]["description"]
    assert "as its title, without naming a period" in request


def test_a_period_the_person_names_is_sent_apart_and_becomes_the_reports_for_every_block():
    """«¿Cuánto vendimos en diciembre?» in a report on «This month» counted the sales of this month under the title
    «Ventas de diciembre de 2026»: the period a question names goes apart, and the Hub makes it the report's."""
    run = tools()["run_block"]
    assert (
        "- `period`: only when the person names a period (last month, December, last year, all time): that one, a month "
        "or a year by its name as `custom` with its first and last day; the report's period becomes it, for every block."
    ) in run["description"]
    assert "period" not in run["parameters"]["required"]
    named = run["parameters"]["$defs"]["PeriodIn"]["properties"]
    assert {"last_month", "last_year", "custom", ""} <= set(named["period"]["enum"])
    assert set(named) == {"period", "period_from", "period_to"}


def test_the_notebook_tells_the_date_of_today_to_name_a_month_or_a_year_by_its_name(monkeypatch):
    """On the 1st of January, «December» is of last year."""
    monkeypatch.setattr(periods, "now", lambda: dt.datetime(2027, 1, 1, 11, 0, tzinfo=dt.UTC))
    this_month = tools(report=Report.objects.create(period="this_month"))["run_block"]["description"]
    assert "Today is 2027-01-01. Its period is this_month, from 2027-01-01 to 2027-01-01." in this_month
    all_time = tools(report=Report.objects.create(period=""))["run_block"]["description"]
    assert all_time.endswith("\n\nToday is 2027-01-01. Its period is all time.")


def test_a_comparison_names_every_kind_of_data_it_compares_and_a_change_adds_the_data_it_asks_for():
    """«This month's sales to compare with the expenses» asked with the sales alone can never be calculated: the block
    names both, and a change that asks for the expenses adds them."""
    description = tools()["run_block"]["description"]
    assert (
        "- `sources`: all the data it needs, each by its `key` with filters of its list in `params` (only those its key "
        "names): a block that compares two kinds of data (the sales with the expenses) names both."
    ) in description
    assert (
        "- To change a block, call it with its `block_id`, only the change the person asks for as `request` and its same "
        "`sources`, adding the data the change asks for (the expenses, to compare it with them): the block keeps its "
        "title, its data and all the change does not touch."
    ) in description


def test_a_request_the_notebook_offers_its_tools_for_is_answered_with_them_alone():
    """The Hub's own tools stay out of that turn: a question its sales figures could answer in words is a block too."""
    offered = [AssistantPageToolIn.model_validate(tool) for tool in tools().values()]
    assert page_tools.alone(offered) and page_tools.alone(offered[-1:])


def test_run_block_takes_the_words_and_the_sources_never_a_code_nor_a_title_for_the_model():
    parameters = tools()["run_block"]["parameters"]
    assert set(parameters["required"]) == {"request", "sources"} and "code" not in parameters["properties"]
    # No «title» key, which pydantic writes from each name and the model never needs.
    assert "title" not in parameters["properties"]["request"]


def test_each_source_is_told_with_the_columns_and_the_filters_this_person_has():
    told = keys(tools()["run_block"])
    assert list(told)[:6] == ["sales", "sale_lines", "products", "customers", "invoices", "cash_sessions"]
    assert "total_spent (amount)" in told["customers"] and "is_active" in told["customers"]
    assert "created_at (date and time)" in told["sales"] and "status" in told["sales"]
    assert "cost (amount)" in told["products"]
    seller = OperationContext(scope=A, actor="x", permissions=frozenset({"reports.manage", "inventory.view_product"}))
    only = keys(tools(seller)["run_block"])
    assert list(only)[0] == "products" and "cost" not in only["products"]
    assert "sales" not in only and "inventory.category.list" not in only


def test_the_lines_of_the_sales_are_told_as_the_source_of_what_sells_most_and_least_of_each_product():
    told = keys(tools()["run_block"])
    lines = told["sale_lines"]
    assert "product" in lines and "sells the most" in lines and "the least" in lines
    for column in ("name (text)", "quantity (number)", "line_total (amount)", "category_id (id)"):
        assert column in lines, column
    assert "the report's period sets its dates" in lines
    assert "sells the most" not in told["sales"] and "sells the most" not in told["products"]


def test_the_kitchen_tickets_are_told_as_the_source_of_how_long_the_kitchen_takes_to_get_a_ticket_out():
    """«What is the average time the kitchen takes to get the orders out?» was answered that no data could tell it: the
    chat hears of a list only what its operation says it holds, so the tickets say they hold their moments."""
    told = " ".join(keys(tools()["run_block"])["kitchen.ticket.list"].split())
    assert (
        "when the ticket was received, started, ready and served, so the kitchen's times can be measured by day, hour or type."
    ) in told


def holds_json(prop: dict) -> bool:
    """Whether a column holds several values or named fields, which its cell carries as a JSON list or object."""
    return any(branch.get("type") in ("array", "object") or "$ref" in branch for branch in [prop, *prop.get("anyOf", [])])


def test_every_column_of_several_values_or_of_fields_is_told_as_the_list_or_the_dict_the_block_reads():
    """The function reads a cell written as a JSON list or object back as a list or a dict: told as text, a block asked
    for each category's products found none with a category, or split «["Bebidas"]» letter by letter."""
    ctx = ctx_for()
    told_as_text = []
    for name in sorted({*(source.operation for source in sources.SOURCES.values()), *sources.listed()}):
        source = sources.source_of(sources.source_key(name))
        told = assistant.source_text(ctx, source)
        properties = sources.row_schema(source).model_json_schema()["properties"]
        for column in sources.columns(ctx, source):
            said = (f"{column} (list)", f"{column} (list of ids)", f"{column} (dict)")
            if holds_json(properties.get(column, {})) and not any(kind in told for kind in said):
                told_as_text.append(f"{name}: {column}")
    assert told_as_text == []
    assert "category_ids (list of ids)" in assistant.source_text(ctx, sources.SOURCES["products"])
    assert "field_values (dict)" in assistant.source_text(ctx, sources.SOURCES["customers"])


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


@pytest.mark.parametrize(
    "reason", ["code_error", "timeout", "source_forbidden", "source_unavailable", "source_too_large", "runner_unavailable"]
)
def test_a_failure_is_heard_in_plain_words_as_something_to_tell_the_person(reason):
    told = heard(status="failed", error={"reason": reason, "message": "This block could not be calculated."})
    assert (told["ok"], told["error"]) == (False, {"reason": reason, "message": "This block could not be calculated."})
    assert "Do not call run_block again" in told["next"] and "traceback" not in json.dumps(told)


@pytest.mark.parametrize("result", [{}, {"status": "empty"}, {"status": "failed", "error": {"reason": "timeout"}}])
def test_a_period_the_request_named_is_heard_as_the_reports_whatever_the_block_shows(result):
    """The chat says so: the other blocks of the report count it too."""
    told = json.loads(assistant.told(block(**result), PeriodIn(period="custom", period_from="2026-12-01", period_to="2026-12-31")))
    assert told["report_period"] == {"period": "custom", "period_from": "2026-12-01", "period_to": "2026-12-31"}
    assert told["next"].startswith("The report's period is now `report_period`, for every block: say so. ")
    assert "report_period" not in json.loads(assistant.told(block(**result)))


def test_no_data_is_heard_as_such():
    told = heard(status="empty")
    assert (told["ok"], told["empty"]) == (True, True)


def test_what_is_heard_never_passes_the_turns_limit():
    outputs = [{"type": "text", "text": "x" * 6000}] * 5
    assert len(assistant.told(block(outputs=outputs))) <= assistant.MAX_TOLD
