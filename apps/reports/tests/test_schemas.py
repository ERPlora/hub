"""The schemas of Reports: what a block asks for (its sources checked against their own lists), a report's period, and
the typed outputs the isolated function hands back."""

import datetime as dt

import pydantic
import pytest
from live.operations import registry

from apps.reports.schemas import (
    BlockAskIn,
    BlockKeptIn,
    BlockRunIn,
    ChartOut,
    ImageOut,
    PeriodIn,
    ReportCreateIn,
    ReportSourceIn,
    ReportTitleIn,
    RunnerAnswer,
    SourceIn,
    TableOut,
)

def fields(error: pydantic.ValidationError) -> set[str]:
    return {".".join(str(part) for part in item["loc"]) for item in error.errors()}


# Sources


def test_a_source_is_one_of_the_lists_reports_reads():
    assert SourceIn(key="sales").params == {}
    with pytest.raises(pydantic.ValidationError) as refused:
        SourceIn(key="payroll")
    assert fields(refused.value) == {"key"}


def test_a_source_is_also_any_list_of_an_app_by_the_name_of_its_read():
    assert SourceIn(key="inventory.category.list").key == "inventory.category.list"
    assert SourceIn(key="expense.expense.list", params={"supplier_id": None}).params == {"supplier_id": None}


@pytest.mark.parametrize("key", ["inventory.category.get", "inventory.category.create", "base.session.me", "a.b.list"])
def test_a_read_that_is_no_list_is_no_source(key):
    with pytest.raises(pydantic.ValidationError) as refused:
        SourceIn(key=key)
    assert fields(refused.value) == {"key"}


def test_the_list_of_one_of_reports_own_sources_is_that_source():
    assert SourceIn(key="sale.sale.list", params={"status": "completed"}).key == "sales"
    assert SourceIn(key="customer.customer.list").key == "customers"


def test_the_data_a_report_opens_with_keeps_the_name_and_the_days_its_list_gave():
    opened = ReportSourceIn(key="expense.expense.list", name="Expenses", dates=("date_from", "date_to"))
    assert (opened.name, opened.dates) == ("Expenses", ("date_from", "date_to"))
    with pytest.raises(pydantic.ValidationError) as refused:
        ReportSourceIn(key="expense.expense.list", name="Expenses", dates=("date_from", "paid_on"))
    assert fields(refused.value) == {"dates"}


def test_a_sources_filters_are_its_lists_own_and_checked_as_it_checks_them():
    assert SourceIn(key="sales", params={"status": "completed", "date_from": "2026-11-01"}).params == {
        "status": "completed",
        "date_from": "2026-11-01",
    }
    with pytest.raises(pydantic.ValidationError) as refused:
        SourceIn(key="sales", params={"status": "pending"})
    assert fields(refused.value) == {"params.status"}


def test_paging_is_reports_own_and_never_a_filter():
    with pytest.raises(pydantic.ValidationError) as refused:
        SourceIn(key="products", params={"limit": 5})
    assert fields(refused.value) == {"params.limit"}


# What a block asks for


def test_a_block_asks_with_its_words_and_one_to_four_sources_never_a_code():
    asked = BlockAskIn(request="  Sales this month ", sources=[{"key": "sales"}])
    assert (asked.request, asked.block_id) == ("Sales this month", None)
    assert "code" not in BlockAskIn.model_fields
    for sources in ([], [{"key": "sales"}] * 5):
        with pytest.raises(pydantic.ValidationError) as refused:
            BlockAskIn(request="Sales", sources=sources)
        assert fields(refused.value) == {"sources"}


def test_the_chat_s_call_a_block_is_asked_from_needs_its_continuation_and_its_id():
    asked = {"report_id": "0193e1c2-7a4b-7c3d-9e8f-0a1b2c3d4e5f", "request": "Sales", "sources": [{"key": "sales"}]}
    assert BlockRunIn(**asked).for_call is None
    chat = BlockRunIn(**asked, for_call={"continuation": "chat-pass", "call_id": "call_7"}).for_call
    assert (chat.continuation, chat.call_id) == ("chat-pass", "call_7")
    assert "for_call" not in BlockAskIn.model_fields
    for missing in ("continuation", "call_id"):
        with pytest.raises(pydantic.ValidationError) as refused:
            BlockRunIn(**asked, for_call={"continuation": "chat-pass", "call_id": "call_7", missing: ""})
        assert fields(refused.value) == {f"for_call.{missing}"}


@pytest.mark.parametrize("value", [" ", "x" * 501])
def test_the_words_have_their_limits(value):
    with pytest.raises(pydantic.ValidationError) as refused:
        BlockAskIn(request=value, sources=[{"key": "sales"}])
    assert fields(refused.value) == {"request"}


def test_the_code_the_hub_keeps_has_its_limit():
    with pytest.raises(pydantic.ValidationError) as refused:
        BlockKeptIn(request="Sales", sources=[{"key": "sales"}], code="x" * 50_001)
    assert fields(refused.value) == {"code"}


# A report's period and title


def test_a_relative_period_takes_no_days_of_its_own():
    period = PeriodIn(period="this_month", period_from="2026-01-01", period_to="2026-01-31")
    assert (period.period, period.period_from, period.period_to) == ("this_month", None, None)


def test_a_custom_period_needs_both_days_in_order():
    period = PeriodIn(period="custom", period_from="2026-10-05", period_to="2026-10-11")
    assert (period.period_from, period.period_to) == (dt.date(2026, 10, 5), dt.date(2026, 10, 11))
    for days in ({"period_from": "2026-10-05"}, {"period_from": "2026-10-11", "period_to": "2026-10-05"}):
        with pytest.raises(pydantic.ValidationError) as refused:
            PeriodIn(period="custom", **days)
        assert fields(refused.value) == {"period_to"}


def test_a_new_report_starts_with_this_month_and_no_data_of_its_own():
    report = ReportCreateIn()
    assert (report.title, report.period, report.sources) == ("", "this_month", [])


@pytest.mark.parametrize("title", ["", "   ", "x" * 121])
def test_a_saved_title_is_one_to_120_characters(title):
    with pytest.raises(pydantic.ValidationError) as refused:
        ReportTitleIn(id="0193b3c2-7f00-7000-8000-000000000001", title=title)
    assert fields(refused.value) == {"title"}


# What the function hands back


def test_the_outputs_are_told_apart_by_their_type():
    answer = RunnerAnswer.model_validate({
        "ok": True,
        "outputs": [
            {"type": "table", "columns": ["Product", "Units"], "rows": [["Caña", 18]]},
            {"type": "image", "media_type": "image/png", "data": "iVBORw0KGgo="},
        ],
        "stdout": "",
        "duration_ms": 10,
    })
    assert [type(output) for output in answer.outputs] == [TableOut, ImageOut]


def test_a_table_keeps_which_columns_hold_amounts_or_percentages_and_marks_none_by_default():
    table = {"type": "table", "columns": ["Method", "Amount"], "rows": [["Card", 665.6]]}

    marked = TableOut.model_validate({**table, "formats": {"Amount": "currency"}})

    assert marked.model_dump()["formats"] == {"Amount": "currency"}
    assert TableOut.model_validate(table).formats == {}
    with pytest.raises(pydantic.ValidationError):
        TableOut.model_validate({**table, "formats": {"Amount": "money"}})


def test_a_chart_keeps_the_format_of_its_values_and_a_plain_one_is_a_number():
    chart = {"type": "chart", "kind": "bar", "labels": ["Coffee"], "values": [19.8]}

    marked = ChartOut.model_validate({**chart, "format": "currency"})

    assert marked.format == "currency"
    assert ChartOut.model_validate(chart).format == "number"
    with pytest.raises(pydantic.ValidationError):
        ChartOut.model_validate({**chart, "format": "money"})


def test_a_failed_answer_says_its_error_and_a_good_one_needs_none():
    with pytest.raises(pydantic.ValidationError):
        RunnerAnswer.model_validate({"ok": False, "stdout": "", "duration_ms": 1})
    with pytest.raises(pydantic.ValidationError):
        RunnerAnswer.model_validate({"ok": False, "error": {"kind": "segfault", "message": "x"}})


# What the screen receives

#: How a block is calculated stays behind: its code, what it printed and its traceback never reach the screen.
BEHIND = {"code", "stdout", "traceback"}


def names(schema) -> set[str]:
    """Every field name a JSON schema holds, at any depth."""
    if isinstance(schema, dict):
        found = set(schema.get("properties", {}))
        return found.union(*(names(value) for value in schema.values()))
    if isinstance(schema, list):
        return set().union(*(names(value) for value in schema))
    return set()


def test_no_answer_of_reports_carries_how_a_block_is_calculated():
    shown = {name: names(op.output.model_json_schema()) & BEHIND for name, op in registry.items() if name.startswith("reports.")}
    assert {name: found for name, found in shown.items() if found} == {}
