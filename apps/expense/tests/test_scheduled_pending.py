"""The scheduled task that picks up the readings left half-way has work only while a reading waits (EXPENSE-F16)."""

import datetime as dt

from django.utils import timezone

from apps.expense.tests.conftest import HUB_DB, as_system, make_expense, run

pytestmark = HUB_DB


def test_the_task_has_work_only_while_a_reading_waits():
    assert run("expense.reading.next_resume", {}, as_system()).at is None
    due = timezone.now() + dt.timedelta(minutes=3)
    make_expense(status="reading", resume_at=due)
    make_expense(status="reading", resume_at=due + dt.timedelta(minutes=1))
    make_expense(status="to_review")
    assert run("expense.reading.next_resume", {}, as_system()).at == due
