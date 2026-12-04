"""The writes on reports: open a notebook (one unsaved per person), save it, rename it, change its period, duplicate it
and delete it, each with its event in the outbox."""

import datetime as dt

import pytest
from live.errors import Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent
from live.operations import get

from apps.reports import events
from apps.reports.models import Block, Report

from .conftest import HUB_DB, ctx_for, person_ctx

pytestmark = HUB_DB


def run(name: str, data: dict, ctx=None):
    op = get(name)
    return op(ctx or ctx_for(), op.input.model_validate(data))


def outbox() -> list[str]:
    return list(OutboxEvent.objects.order_by("created_at", "id").values_list("name", flat=True))


def saved(title: str = "November", **fields) -> Report:
    return Report.objects.create(title=title, saved_at=dt.datetime(2026, 11, 30, tzinfo=dt.UTC), **fields)


def block(report: Report, position: int = 1, **fields) -> Block:
    return Block.objects.create(report=report, position=position, request=f"Block {position}", code="show.text(1)", **fields)


# Open a notebook


def test_a_new_notebook_is_unsaved_of_this_month_and_belongs_to_whoever_opened_it(ana):
    report = run("reports.report.create", {}, person_ctx(ana))
    row = Report.objects.get(pk=report.id)
    assert (report.saved, report.period, report.blocks, report.sources) == (False, "this_month", [], [])
    assert (row.saved_at, row.created_by) == (None, ana.person)
    assert outbox() == [events.REPORT_CREATED]


def test_a_notebook_opened_from_a_list_keeps_its_data_and_its_filters(ana):
    report = run(
        "reports.report.create",
        {"sources": [{"key": "sales", "params": {"status": "completed"}}], "period": ""},
        person_ctx(ana),
    )
    assert [(source.key, source.label, source.params) for source in report.sources] == [
        ("sales", "the sales", {"status": "completed"})
    ]
    assert report.period == ""


def test_opening_a_notebook_discards_the_one_that_person_left_unsaved_and_nobody_elses(ana, marta):
    left = run("reports.report.create", {}, person_ctx(ana))
    hers = run("reports.report.create", {}, person_ctx(marta))
    kept = saved()
    run("reports.report.create", {}, person_ctx(ana))
    remaining = set(Report.objects.values_list("pk", flat=True))
    assert left.id not in remaining
    assert {hers.id, kept.pk} <= remaining


# Save and rename


def test_saving_names_the_notebook_and_puts_it_on_the_reports_page(ana):
    report = run("reports.report.create", {}, person_ctx(ana))
    saved_one = run("reports.report.save", {"id": str(report.id), "title": " November at a glance "}, person_ctx(ana))
    row = Report.objects.get(pk=report.id)
    assert (saved_one.saved, saved_one.title, row.title) == (True, "November at a glance", "November at a glance")
    assert row.saved_at is not None
    assert outbox()[-1] == events.REPORT_UPDATED


def test_an_unsaved_notebook_is_nobody_elses_to_save(ana, marta):
    report = run("reports.report.create", {}, person_ctx(ana))
    with pytest.raises(NotFound):
        run("reports.report.save", {"id": str(report.id), "title": "Mine"}, person_ctx(marta))


def test_a_report_is_renamed_by_its_name_as_a_person_says_it():
    report = saved("November at a glance")
    saved("Staff of the month")
    renamed = run("reports.report.rename", {"called": "november", "title": "November"})
    assert (renamed.id, Report.objects.get(pk=report.pk).title) == (report.pk, "November")
    assert outbox() == [events.REPORT_UPDATED]


def test_a_name_that_fits_several_reports_asks_which_and_one_that_fits_none_says_so():
    saved("Sales of November")
    saved("Sales of October")
    with pytest.raises(Conflict) as several:
        run("reports.report.rename", {"called": "sales", "title": "Sales"})
    assert several.value.code == "reports.report_ambiguous"
    with pytest.raises(NotFound):
        run("reports.report.rename", {"called": "payroll", "title": "Payroll"})


# The period


def test_a_custom_period_keeps_its_days_and_a_relative_one_none():
    report = saved()
    changed = run(
        "reports.report.set_period",
        {"id": str(report.pk), "period": "custom", "period_from": "2026-10-05", "period_to": "2026-10-11"},
    )
    assert (changed.period, changed.period_from, changed.period_to) == ("custom", dt.date(2026, 10, 5), dt.date(2026, 10, 11))
    changed = run("reports.report.set_period", {"id": str(report.pk), "period": "last_month"})
    assert (changed.period, changed.period_from, changed.period_to) == ("last_month", None, None)
    assert outbox() == [events.REPORT_UPDATED, events.REPORT_UPDATED]


# Duplicate and delete


def test_a_duplicate_is_a_saved_copy_with_its_blocks_in_their_order(ana):
    report = saved("November", period="last_month")
    block(report, 1, chart="bar")
    block(report, 2)
    copy = run("reports.report.duplicate", {"id": str(report.pk)}, person_ctx(ana))
    assert (copy.title, copy.saved, copy.period) == ("November (copy)", True, "last_month")
    assert [(item.request, item.position, item.chart) for item in copy.blocks] == [
        ("Block 1", 1, "bar"),
        ("Block 2", 2, ""),
    ]
    assert Block.objects.count() == 4
    assert outbox() == [events.REPORT_CREATED]


def test_a_long_title_still_fits_with_its_copy_mark():
    copy = run("reports.report.duplicate", {"id": str(saved("x" * 120).pk)})
    assert len(copy.title) <= 120 and copy.title.endswith(" (copy)")


def test_deleting_a_report_takes_its_blocks():
    report = saved()
    block(report)
    assert run("reports.report.delete", {"id": str(report.pk)}).id == report.pk
    assert (Report.objects.count(), Block.objects.count()) == (0, 0)
    assert outbox() == [events.REPORT_DELETED]


def test_a_report_deleted_elsewhere_no_longer_exists():
    report_id = saved().pk
    Report.objects.filter(pk=report_id).delete()
    with pytest.raises(NotFound):
        run("reports.report.delete", {"id": str(report_id)})


# Permissions


@pytest.mark.parametrize(
    ("name", "data"),
    [
        ("reports.report.create", {}),
        ("reports.report.rename", {"called": "November", "title": "x"}),
        ("reports.report.delete", {"called": "November"}),
    ],
)
def test_an_employee_manages_no_report(name, data):
    saved()
    with pytest.raises(PermissionDenied):
        run(name, data, ctx_for("hub_employee"))
