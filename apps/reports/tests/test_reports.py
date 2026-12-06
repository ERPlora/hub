"""The writes on reports: open a notebook (one unsaved per person), save it, rename it, change its period, duplicate it
and delete it, each with its event in the outbox."""

import datetime as dt

import pytest
from live.errors import NotFound, PermissionDenied

from apps.reports import events
from apps.reports.models import Block, Report

from .conftest import HUB_DB, ctx_for, outbox, person_ctx, run, saved

pytestmark = HUB_DB





def block(report: Report, position: int = 1, **fields) -> Block:
    return Block.objects.create(report=report, position=position, request=f"Block {position}", code="show.text(1)", **fields)


# Open a notebook


def test_a_new_notebook_is_unsaved_of_this_month_and_belongs_to_whoever_opened_it(ana):
    report = run("reports.report.create", {}, person_ctx(ana))
    row = Report.objects.get(pk=report.id)
    assert (report.saved, report.period, report.blocks, report.sources) == (False, "this_month", [], [])
    assert (row.saved_at, row.created_by) == (None, ana.person)
    assert outbox() == [events.REPORT_CREATED]


def test_a_notebook_opened_from_a_list_keeps_its_data_its_filters_and_how_the_list_showed_them(ana):
    opened = {"key": "sales", "params": {"status": "completed", "payment_method_name": "Card"}, "shown": ["Completed", "Card"]}
    report = run("reports.report.create", {"sources": [opened], "period": "today"}, person_ctx(ana))
    assert [(source.key, source.label, source.params, source.shown) for source in report.sources] == [
        ("sales", "Sales", {"status": "completed", "payment_method_name": "Card"}, ["Completed", "Card"])
    ]
    assert report.period == "today"
    copy = run("reports.report.duplicate", {"id": str(report.id)}, person_ctx(ana))
    assert [source.shown for source in copy.sources] == [["Completed", "Card"]]


def test_a_block_reads_no_text_of_a_list_only_its_filters(ana):
    report = run("reports.report.create", {}, person_ctx(ana))
    block(Report.objects.get(pk=report.id), sources=[{"key": "sales", "params": {}}])
    [source] = run("reports.report.detail", {"id": str(report.id)}, person_ctx(ana)).blocks[0].sources
    assert (source.label, source.shown) == ("Sales", [])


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
    assert (row.saved_at is not None, row.saved_by) == (True, ana.person)
    assert outbox()[-1] == events.REPORT_UPDATED


def test_saving_again_says_who_saved_it_last_and_when(ana, marta):
    report = saved(saved_by=ana.person)
    first = Report.objects.get(pk=report.pk).saved_at
    run("reports.report.save", {"id": str(report.pk), "title": "November"}, person_ctx(marta))
    row = Report.objects.get(pk=report.pk)
    assert (row.saved_by, row.saved_at > first) == (marta.person, True)


def test_an_unsaved_notebook_is_nobody_elses_to_save(ana, marta):
    report = run("reports.report.create", {}, person_ctx(ana))
    with pytest.raises(NotFound):
        run("reports.report.save", {"id": str(report.id), "title": "Mine"}, person_ctx(marta))


def test_a_report_is_renamed():
    report = saved("November at a glance")
    renamed = run("reports.report.rename", {"id": str(report.pk), "title": " November "})
    assert (renamed.id, Report.objects.get(pk=report.pk).title) == (report.pk, "November")
    assert outbox() == [events.REPORT_UPDATED]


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
    assert (copy.title, copy.saved, copy.period) == ("Copy of November", True, "last_month")
    assert [(item.request, item.position, item.chart) for item in copy.blocks] == [
        ("Block 1", 1, "bar"),
        ("Block 2", 2, ""),
    ]
    assert Block.objects.count() == 4
    assert outbox() == [events.REPORT_CREATED]


def test_a_long_title_still_fits_with_its_copy_mark():
    copy = run("reports.report.duplicate", {"id": str(saved("x" * 120).pk)})
    assert len(copy.title) <= 120 and copy.title.startswith("Copy of x")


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
        ("reports.report.rename", {"title": "x"}),
        ("reports.report.delete", {}),
    ],
)
def test_an_employee_manages_no_report(name, data):
    report = saved()
    with pytest.raises(PermissionDenied):
        run(name, {"id": str(report.pk), **data}, ctx_for("hub_employee"))
