"""A report (REPORTS-F07) or a block (REPORTS-F05) duplicated twice by the same attempt: the answer of the first was lost on
its way and «Duplicate» sends it again with its key. One copy; the retry gets the one the first made."""

import pytest
from django.utils import translation
from live.errors import Conflict

from apps.reports import events
from apps.reports.models import Block, Report
from base.tests.sent_twice import sent_twice

from .conftest import HUB_DB, outbox, run, saved

pytestmark = HUB_DB
KEY = "attempt-0190c5a0-0001"


def block(report: Report, position: int = 1) -> Block:
    return Block.objects.create(report=report, position=position, request=f"Block {position}", code="show.text(1)")


def duplicate(what: str, original, **more):
    return run(f"reports.{what}.duplicate", {"id": str(original.pk), **more})


def order(report: Report) -> list[tuple[str, int]]:
    return list(report.blocks.order_by("position").values_list("request", "position"))


# A report (REPORTS-F07)


def test_a_report_duplicated_again_by_the_same_attempt_is_copied_once_with_its_blocks():
    report = saved("November")
    block(report)
    first, again = sent_twice("reports.report.duplicate", lambda **key: duplicate("report", report, **key), KEY)
    assert (again.id, again.title, [copied.request for copied in again.blocks]) == (first.id, "Copy of November", ["Block 1"])
    assert Report.objects.count() == 2
    assert outbox() == [events.REPORT_CREATED]


def test_a_report_duplicated_by_other_attempts_or_without_one_is_copied_each_time():
    report = saved("November")
    duplicate("report", report, attempt_key=KEY)
    duplicate("report", report, attempt_key=f"{KEY}-other")
    duplicate("report", report)
    assert Report.objects.count() == 4


# A block (REPORTS-F05)


def test_a_block_duplicated_again_by_the_same_attempt_is_copied_once_and_the_others_make_room_once():
    report = saved()
    first_block, _ = block(report), block(report, 2)
    first, again = sent_twice("reports.block.duplicate", lambda **key: duplicate("block", first_block, **key), KEY)
    assert (again.id, again.position) == (first.id, 2)
    assert order(report) == [("Block 1", 1), ("Block 1", 2), ("Block 2", 3)]
    assert outbox() == [events.BLOCK_CREATED]


def test_a_block_duplicated_by_other_attempts_or_without_one_is_copied_each_time():
    report = saved()
    original = block(report)
    duplicate("block", original, attempt_key=KEY)
    duplicate("block", original, attempt_key=f"{KEY}-other")
    duplicate("block", original)
    assert [position for _, position in order(report)] == [1, 2, 3, 4]


@pytest.mark.parametrize(
    ("what", "language", "said"),
    [
        ("report", "en", "Copy of November was already made: duplicating again makes another copy."),
        ("report", "es", "Copy of November ya se hizo: si vuelves a duplicar se hará otra copia."),
        ("block", "en", "The copy of the block was already made: duplicating again makes another copy."),
        ("block", "es", "La copia del bloque ya se hizo: si vuelves a duplicar se hará otra copia."),
    ],
)
def test_the_key_of_a_copy_with_another_original_is_refused_saying_what_it_made(what, language, said):
    november, december = saved("November"), saved("December")
    originals = {"report": (november, december), "block": (block(november), block(december))}[what]
    duplicate(what, originals[0], attempt_key=KEY)
    with translation.override(language), pytest.raises(Conflict) as refused:
        duplicate(what, originals[1], attempt_key=KEY)
    assert (refused.value.code, refused.value.message) == ("reports.attempt_key_reused", said)
    assert (Report.objects.count(), Block.objects.count()) == ((3, 3) if what == "report" else (2, 3))
