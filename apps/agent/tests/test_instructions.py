"""What the model is told before a task of the agent."""

import datetime as dt

import pytest
from django.utils import timezone

from apps.agent import instructions
from apps.agent.task import Task
from base.models import Hub
from base.operations_told import MAX_CHARS

from .conftest import HUB_DB, A, in_business_a

__all__ = ["in_business_a"]
pytestmark = HUB_DB


@pytest.fixture(autouse=True)
def noon(monkeypatch):
    monkeypatch.setattr(timezone, "now", lambda: dt.datetime(2026, 12, 29, 0, 8, tzinfo=dt.UTC))
    Hub.objects.filter(slug=A.key).update(name="Bar A", timezone="Europe/Madrid")


def told(**more) -> str:
    return instructions.of(A, Task(**{"app": "flow", "language": "es", "instructions": "Water the plants.", **more}))


def test_it_says_for_whom_it_works_in_which_language_and_how_it_answers():
    text = told()
    assert "agent of the business «Bar A»" in text
    assert "Answer in Spanish" in text
    assert "`answer`" in text


def test_the_task_goes_after_what_never_changes_and_the_clock_last():
    text = told()
    assert "- Time zone: Europe/Madrid. Now there: Tuesday 2026-12-29 01:08 (UTC+01:00)." in text
    assert text.index("agent of the business") < text.index("Water the plants.") < text.index("Now there: ")


def test_an_amount_is_sent_in_the_minor_unit_of_the_business_s_currency():
    assert "17,00 € → 1700" in told().replace("\u00a0", " ")


def test_the_operations_of_the_task_are_told_with_their_data():
    text = told(operations={"task.task.list": {"kind": "query", "input": {}}})
    assert 'task.task.list: {"kind":"query","input":{}}' in text


def test_too_many_to_tell_at_once_are_told_by_name_and_described_on_demand():
    text = told(operations={"task.task.list": {"description": "x" * MAX_CHARS}, "task.task.create": {}})
    assert "task.task.list, task.task.create" in text and "`describe`" in text
    assert "xxx" not in text


def test_without_operations_of_its_own_it_looks_them_up_and_with_none_it_is_told_so():
    assert "`describe` with nothing" in told()
    assert "no tool" in told(operations={})
