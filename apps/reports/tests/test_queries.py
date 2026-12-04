"""The reads of Reports: the saved reports, a report with its blocks (each with the last result its reader
calculated, never someone else's), the sources a person may use and the notebook's tools."""

import datetime as dt

import pytest
from live.context import OperationContext
from live.errors import NotFound, PermissionDenied
from live.operations import get

from apps.reports.models import Block, Report

from .conftest import HUB_DB, A, ctx_for, person_ctx

pytestmark = HUB_DB

NOW = dt.datetime(2026, 12, 2, 10, 0, tzinfo=dt.UTC)


def run(name: str, data: dict, ctx=None):
    op = get(name)
    return op(ctx or ctx_for(), op.input.model_validate(data))


def saved(title: str, **fields) -> Report:
    return Report.objects.create(title=title, saved_at=NOW, **fields)


def calculated(report: Report, by, position: int = 1) -> Block:
    return Block.objects.create(
        report=report,
        position=position,
        request="Sales this month",
        code='show.figure("Sales", 1250.5, format="currency")',
        sources=[{"key": "sales", "params": {}}],
        status="done",
        outputs=[{"type": "figure", "label": "Sales", "value": 1250.5, "format": "currency"}],
        duration_ms=640,
        calculated_at=NOW,
        calculated_by=by,
    )


# The list


def test_the_list_has_the_saved_reports_only_most_recent_first_with_their_blocks(ana):
    older = saved("October")
    newer = saved("November")
    calculated(newer, ana.person)
    Report.objects.create(created_by=ana.person)  # a notebook left unsaved
    page = run("reports.report.list", {}, person_ctx(ana))
    assert [(row.title, row.blocks) for row in page.rows] == [("November", 1), ("October", 0)]
    assert page.total == 2
    assert {older.pk, newer.pk} == {row.id for row in page.rows}


def test_the_list_says_when_its_reader_last_calculated_a_report(ana, marta):
    report = saved("November")
    calculated(report, marta.person)
    assert run("reports.report.list", {}, person_ctx(ana)).rows[0].calculated_at is None
    assert run("reports.report.list", {}, person_ctx(marta)).rows[0].calculated_at == NOW


def test_the_list_searches_by_a_piece_of_the_title_and_pages():
    for title in ("Café sales", "Staff", "Cafes by hour"):
        saved(title)
    assert [row.title for row in run("reports.report.list", {"search": "cafe"}).rows] == ["Cafes by hour", "Café sales"]
    page = run("reports.report.list", {"limit": 1, "offset": 1})
    assert (len(page.rows), page.total, page.limit, page.offset) == (1, 3, 1, 1)


# A report with its blocks


def test_a_report_comes_with_its_blocks_and_each_reader_sees_only_the_result_they_calculated(ana, marta):
    report = saved("November", period="last_month")
    calculated(report, ana.person)
    mine = run("reports.report.detail", {"id": str(report.pk)}, person_ctx(ana))
    [block] = mine.blocks
    assert (mine.title, mine.saved, mine.period) == ("November", True, "last_month")
    assert (block.request, block.sources[0].key, block.sources[0].label) == ("Sales this month", "sales", "the sales")
    assert (block.result.status, block.result.outputs[0].value, block.result.calculated_at) == ("done", 1250.5, NOW)
    [theirs] = run("reports.report.detail", {"id": str(report.pk)}, person_ctx(marta)).blocks
    assert (theirs.code, theirs.result) == (block.code, None)


def test_a_report_is_found_by_its_name_too():
    report = saved("November at a glance")
    assert run("reports.report.detail", {"called": "november"}).id == report.pk


def test_an_unsaved_notebook_is_only_its_openers(ana, marta):
    draft = Report.objects.create(created_by=ana.person)
    assert run("reports.report.detail", {"id": str(draft.pk)}, person_ctx(ana)).saved is False
    with pytest.raises(NotFound):
        run("reports.report.detail", {"id": str(draft.pk)}, person_ctx(marta))


def test_an_employee_sees_no_report():
    saved("November")
    with pytest.raises(PermissionDenied):
        run("reports.report.list", {}, ctx_for("hub_employee"))


# The sources and the tools


def test_the_sources_are_those_the_person_may_read_with_the_columns_they_see():
    ctx = OperationContext(
        scope=A, actor="tester", permissions=frozenset({"reports.view", "inventory.view_product"}), language="en"
    )
    [products] = run("reports.source.list", {}, ctx).sources
    assert (products.key, products.label, products.operation, products.dated) == (
        "products",
        "the products",
        "inventory.product.list",
        False,
    )
    assert "price" in products.columns and "cost" not in products.columns


def test_the_notebook_offers_the_assistant_its_two_tools():
    assert [tool.name for tool in run("reports.tool.list", {}).tools] == ["run_block", "cannot_answer"]
