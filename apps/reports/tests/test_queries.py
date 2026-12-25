"""The reads of Reports: the saved reports, a report with its blocks (each with the last result its reader
calculated, never someone else's), the sources a person may use and the notebook's tools."""

import datetime as dt

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.context import OperationContext
from live.errors import NotFound, PermissionDenied

from apps.reports.models import Block, Report
from base.tenancy.context import current_alias
from base.tests.staff_named import named_only_in_staff, one_read_of_staff, staff_reads

from .conftest import HUB_DB, A, ctx_for, person_ctx, run, saved

pytestmark = HUB_DB

NOW = dt.datetime(2026, 12, 2, 10, 0, tzinfo=dt.UTC)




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


def test_the_list_says_who_saved_each_report_last(ana):
    saved("November", saved_by=ana.person)
    assert run("reports.report.list", {}).rows[0].saved_by == "ana"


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


def test_the_list_sorts_by_the_title_or_the_last_change_both_ways(ana):
    for title in ("b Staff", "A Sales", "c Cafes"):
        saved(title)
    calculated(Report.objects.get(title="A Sales"), ana.person)
    Report.objects.filter(title="A Sales").update(updated_at=NOW)

    def titles(sort: str) -> list[str]:
        return [row.title for row in run("reports.report.list", {"sort": sort}).rows]

    assert titles("title") == ["A Sales", "b Staff", "c Cafes"]
    assert titles("-title") == ["c Cafes", "b Staff", "A Sales"]
    assert titles("-updated_at")[0] == titles("updated_at")[-1]
    assert titles("updated_at") == list(reversed(titles("-updated_at")))
    assert run("reports.report.list", {}).rows[0].title == titles("-updated_at")[0]


def test_the_list_sorts_only_by_what_it_offers():
    with pytest.raises(ValueError):
        run("reports.report.list", {"sort": "saved_by__name"})


# A report with its blocks


def test_a_report_comes_with_its_blocks_and_each_reader_sees_only_the_result_they_calculated(ana, marta):
    report = saved("November", period="last_month")
    calculated(report, ana.person)
    mine = run("reports.report.detail", {"id": str(report.pk)}, person_ctx(ana))
    [block] = mine.blocks
    assert (mine.title, mine.saved, mine.period) == ("November", True, "last_month")
    assert (block.request, block.sources[0].key, block.sources[0].label) == ("Sales this month", "sales", "Sales")
    assert (block.result.status, block.result.outputs[0].value, block.result.calculated_at) == ("done", 1250.5, NOW)
    [theirs] = run("reports.report.detail", {"id": str(report.pk)}, person_ctx(marta)).blocks
    assert (theirs.request, theirs.result) == (block.request, None)


def test_a_list_that_is_not_one_of_reports_own_goes_by_the_name_its_list_gave_in_the_report_and_its_blocks(ana):
    opened = [{"key": "inventory.category.list", "params": {"search": "Dr"}, "name": "Categories", "shown": ["Dr"]}]
    report = saved("Categories", sources=opened)
    Block.objects.create(report=report, position=1, request="How many?", sources=[{"key": "inventory.category.list", "params": {}}])
    detail = run("reports.report.detail", {"id": str(report.pk)}, person_ctx(ana))
    assert [(source.key, source.label, source.shown) for source in detail.sources] == [
        ("inventory.category.list", "Categories", ["Dr"])
    ]
    assert [(source.key, source.label) for source in detail.blocks[0].sources] == [("inventory.category.list", "Categories")]


def test_an_unsaved_notebook_is_only_its_openers(ana, marta):
    draft = Report.objects.create(created_by=ana.person)
    assert run("reports.report.detail", {"id": str(draft.pk)}, person_ctx(ana)).saved is False
    with pytest.raises(NotFound):
        run("reports.report.detail", {"id": str(draft.pk)}, person_ctx(marta))


def test_an_employee_sees_no_report():
    saved("November")
    with pytest.raises(PermissionDenied):
        run("reports.report.list", {}, ctx_for("hub_employee"))


# The blocks on the Home


def test_the_blocks_on_the_home_are_those_of_saved_reports_by_report_name_and_place(ana):
    top = Block.objects.create(report=saved("October"), position=1, request="Top products")
    november_report = saved("November")
    Block.objects.create(report=november_report, position=1, request="Off the Home")
    november = calculated(november_report, ana.person, position=2)
    draft = calculated(Report.objects.create(created_by=ana.person), ana.person)
    Block.objects.filter(pk__in=[november.pk, top.pk, draft.pk]).update(pinned=True)

    rows = run("reports.block.pinned", {}, person_ctx(ana)).rows

    assert [(row.id, row.title, row.request) for row in rows] == [
        (november.pk, "November", "Sales this month"),
        (top.pk, "October", "Top products"),
    ]


def test_an_employee_sees_no_block_on_the_home():
    with pytest.raises(PermissionDenied):
        run("reports.block.pinned", {}, ctx_for("hub_employee"))


def test_the_home_has_a_panel_per_block_on_it_for_whoever_views_reports_and_none_for_an_employee(ana):
    block = calculated(saved("November"), ana.person)
    Block.objects.filter(pk=block.pk).update(pinned=True)

    def panels(ctx):
        return [panel for panel in run("base.widget.list", {}, ctx).widgets if panel.app == "reports"]

    [panel] = panels(person_ctx(ana))
    assert (panel.key, panel.title, panel.component, panel.framed) == (f"reports.block.{block.pk}", "November", "BlockPanel", False)
    assert panel.params == {"id": str(block.pk), "title": "November", "request": "Sales this month"}
    assert panels(ctx_for("hub_employee")) == []


# The sources and the tools


def test_the_sources_are_those_the_person_may_read_with_the_columns_they_see():
    ctx = OperationContext(
        scope=A, actor="tester", permissions=frozenset({"reports.view", "inventory.view_product"}), language="en"
    )
    [products] = run("reports.source.list", {}, ctx).sources
    assert (products.key, products.label, products.operation, products.dated) == (
        "products",
        "Products",
        "inventory.product.list",
        False,
    )
    assert "price" in products.columns and "cost" not in products.columns


def test_the_notebook_offers_the_assistant_its_two_tools():
    assert [tool.name for tool in run("reports.tool.list", {}).tools] == ["run_block", "cannot_answer"]


def test_whoever_saved_a_report_is_named_by_their_staff_record_with_one_read_of_staff(make_user):
    for number, name in enumerate(("Irene", "Bea", "Luis")):
        saved(f"Report {name}", saved_by=named_only_in_staff(make_user(f"p{number}"), name, "QA").person)

    with CaptureQueriesContext(connections[current_alias()]) as queries:
        rows = run("reports.report.list", {}).rows

    assert {row.title: row.saved_by for row in rows} == {
        "Report Irene": "Irene QA",
        "Report Bea": "Bea QA",
        "Report Luis": "Luis QA",
    }
    assert staff_reads(queries) == one_read_of_staff()
