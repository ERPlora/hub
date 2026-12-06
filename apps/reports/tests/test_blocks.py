"""The writes on blocks: keep a calculation's outcome (a new block, a changed one or a recalculated one), the chart
chosen, duplicate, move and delete, each with its event in the outbox."""

import pytest
from live.context import OperationContext
from live.errors import NotFound, PermissionDenied

from apps.reports import events
from apps.reports.models import Block, Report

from .conftest import HUB_DB, A, ctx_for, outbox, person_ctx, run, saved

pytestmark = HUB_DB

CODE = 'show.figure("Sales", data["sales"]["total"].sum(), format="currency")'
DONE = {"status": "done", "outputs": [{"type": "text", "text": "You sold €12.50."}], "duration_ms": 512}
FAILED = {"status": "failed", "error_code": "code_error", "error_message": "This block could not be calculated.",
          "traceback": "KeyError: 'total'"}





def blocks(report: Report, *requests: str) -> list[Block]:
    return [
        Block.objects.create(report=report, position=position, request=request, code=CODE, sources=[{"key": "sales"}])
        for position, request in enumerate(requests, start=1)
    ]


def asked(request: str = "Sales this month", code: str = CODE) -> dict:
    return {"request": request, "sources": [{"key": "sales"}], "code": code}


def record(report: Report, outcome: dict, *, ctx=None, block_id=None, ask: dict | None = None):
    data = {"report_id": str(report.pk), "block_id": str(block_id) if block_id else None, "asked": ask, "outcome": outcome}
    return run("reports.block.record", data, ctx)


def order(report: Report) -> list[str]:
    return list(report.blocks.values_list("request", flat=True))


# Keeping an outcome


def test_a_new_block_goes_at_the_end_with_what_it_asked_and_its_result_signed_by_whoever_calculated_it(ana):
    report = saved()
    blocks(report, "First")
    block = record(report, DONE, ctx=person_ctx(ana), ask=asked())
    row = Block.objects.get(pk=block.id)
    assert (block.position, block.request, [source.key for source in block.sources]) == (2, "Sales this month", ["sales"])
    assert (block.result.status, block.result.outputs[0].text, block.result.duration_ms) == ("done", "You sold €12.50.", 512)
    assert (row.code, row.calculated_by, row.calculated_at is not None, row.corrected) == (CODE, ana.person, True, False)
    assert outbox() == [events.BLOCK_CALCULATED]


def test_a_failed_calculation_is_kept_with_its_reason_in_plain_words_and_its_error_on_the_hub(ana):
    block = record(saved(), FAILED, ctx=person_ctx(ana), ask=asked())
    assert (block.result.status, block.result.error.reason, block.result.error.message) == (
        "failed",
        "code_error",
        "This block could not be calculated.",
    )
    assert Block.objects.get(pk=block.id).traceback == "KeyError: 'total'"


def test_a_block_corrected_on_the_hub_says_so_until_it_is_calculated_again(ana):
    report = saved()
    ctx = person_ctx(ana)
    fixed = record(report, {**DONE, "corrected": True}, ctx=ctx, ask=asked(code="show.text(1)"))
    assert (Block.objects.get(pk=fixed.id).code, fixed.result.corrected, fixed.result.error) == ("show.text(1)", True, None)
    again = record(report, {"status": "empty"}, ctx=ctx, block_id=fixed.id)
    assert (again.request, Block.objects.get(pk=fixed.id).code, again.result.status, again.result.corrected) == (
        "Sales this month",
        "show.text(1)",
        "empty",
        False,
    )


def test_an_outcome_for_a_block_that_is_gone_or_another_reports_is_refused():
    report, other = saved(), saved()
    [elsewhere] = blocks(other, "Elsewhere")
    with pytest.raises(NotFound):
        record(report, DONE, block_id=elsewhere.pk)


# The chart, duplicate, move, delete


def test_the_chart_chosen_is_kept_without_recalculating():
    [block] = blocks(saved(), "Top products")
    assert run("reports.block.set_chart", {"id": str(block.pk), "chart": "bar"}).chart == "bar"
    assert run("reports.block.set_chart", {"id": str(block.pk), "chart": "table"}).chart == "table"
    assert run("reports.block.set_chart", {"id": str(block.pk), "chart": ""}).chart == ""
    assert outbox() == [events.BLOCK_UPDATED] * 3


def test_a_duplicate_goes_right_under_its_block_with_the_same_result():
    report = saved()
    first, _ = blocks(report, "First", "Second")
    Block.objects.filter(pk=first.pk).update(status="done", outputs=DONE["outputs"])
    copy = run("reports.block.duplicate", {"id": str(first.pk)})
    assert (copy.position, copy.request) == (2, "First")
    assert order(report) == ["First", "First", "Second"]
    assert Block.objects.get(pk=copy.id).outputs == DONE["outputs"]
    assert outbox() == [events.BLOCK_CREATED]


@pytest.mark.parametrize(
    ("moved", "position", "expected"),
    [(0, 2, ["B", "A", "C"]), (2, 1, ["C", "A", "B"]), (1, 9, ["A", "C", "B"]), (0, 1, ["A", "B", "C"])],
)
def test_a_block_moves_to_its_new_place_and_the_others_make_room(moved, position, expected):
    report = saved()
    rows = blocks(report, "A", "B", "C")
    run("reports.block.move", {"id": str(rows[moved].pk), "position": position})
    assert order(report) == expected
    assert list(report.blocks.values_list("position", flat=True)) == [1, 2, 3]


def test_deleting_a_block_closes_the_gap():
    report = saved()
    _, second, _ = blocks(report, "A", "B", "C")
    assert run("reports.block.delete", {"id": str(second.pk)}).id == second.pk
    assert list(report.blocks.values_list("request", "position")) == [("A", 1), ("C", 2)]
    assert outbox() == [events.BLOCK_DELETED]


# Putting a block on the Home


def test_a_block_put_on_the_home_is_marked_and_taken_off_again():
    [block] = blocks(saved(), "Sales this month")
    assert run("reports.block.pin", {"id": str(block.pk)}).pinned is True
    assert Block.objects.get(pk=block.pk).pinned is True
    assert run("reports.block.unpin", {"id": str(block.pk)}).pinned is False
    assert Block.objects.get(pk=block.pk).pinned is False
    assert outbox() == [events.BLOCK_UPDATED] * 2


def test_a_block_starts_off_the_home_and_its_duplicate_stays_off_it():
    [block] = blocks(saved(), "Sales this month")
    assert run("reports.report.detail", {"id": str(block.report_id)}).blocks[0].pinned is False
    run("reports.block.pin", {"id": str(block.pk)})
    assert run("reports.block.duplicate", {"id": str(block.pk)}).pinned is False


def test_whoever_only_views_reports_puts_no_block_on_the_home():
    [block] = blocks(saved(), "Sales this month")
    viewer = OperationContext(scope=A, actor="tester", permissions=frozenset({"reports.view"}), language="en")
    for name in ("reports.block.pin", "reports.block.unpin"):
        with pytest.raises(PermissionDenied):
            run(name, {"id": str(block.pk)}, viewer)


def test_a_block_of_someone_elses_unsaved_notebook_is_not_there(ana, marta):
    [block] = blocks(Report.objects.create(created_by=ana.person), "Mine")
    with pytest.raises(NotFound):
        run("reports.block.delete", {"id": str(block.pk)}, person_ctx(marta))


def test_an_employee_changes_no_block():
    [block] = blocks(saved(), "A")
    with pytest.raises(PermissionDenied):
        run("reports.block.delete", {"id": str(block.pk)}, ctx_for("hub_employee"))
