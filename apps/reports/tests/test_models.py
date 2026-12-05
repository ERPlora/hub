"""Models of Reports: a report with its blocks in order; a block keeps what it asks, its code, its data and its last
result. The initial migration only creates tables, so it goes back as it came."""

from apps.reports.models import Block, Report
from base.tests.migration_steps import python_steps

from .conftest import HUB_DB

pytestmark = HUB_DB


def make_report(**fields) -> Report:
    return Report.objects.create(**fields)


def make_block(report: Report, position: int = 1, **fields) -> Block:
    return Block.objects.create(report=report, position=position, request="Sales this month", **fields)


def test_keys_are_uuid7():
    report = make_report()
    block = make_block(report)
    assert (report.pk.version, block.pk.version) == (7, 7)


def test_a_new_report_is_an_unsaved_notebook_of_the_whole_time_with_no_data_of_its_own():
    report = make_report()
    report.refresh_from_db()
    assert (report.title, report.saved_at, report.saved_by, report.created_by, report.sources) == ("", None, None, None, [])
    assert (report.period, report.period_from, report.period_to) == ("", None, None)
    assert report.created_at is not None and report.updated_at is not None


def test_a_new_block_has_no_result_yet():
    block = make_block(make_report())
    block.refresh_from_db()
    assert (block.code, block.sources, block.chart, block.status, block.outputs) == ("", [], "", "", [])
    assert (block.error_code, block.error_message, block.traceback, block.stdout) == ("", "", "", "")
    assert (block.duration_ms, block.corrected, block.calculated_at, block.calculated_by) == (None, False, None, None)


def test_the_choices():
    assert Block.Status.values == ["done", "empty", "failed"]
    assert Block.Chart.values == ["line", "bar", "list", "table"]
    assert Report.Period.values == [
        "today", "yesterday", "last_7_days", "last_30_days", "this_week", "last_week", "this_month", "last_month",
        "this_year", "last_year", "custom",
    ]


def test_blocks_come_in_their_order():
    report = make_report()
    second = make_block(report, 2)
    first = make_block(report, 1)
    assert list(report.blocks.all()) == [first, second]


def test_deleting_a_report_takes_its_blocks():
    report = make_report()
    make_block(report)
    report.delete()
    assert Block.objects.count() == 0


def test_the_initial_migration_only_creates_tables():
    assert python_steps("apps.reports.migrations.0001_initial") == []
