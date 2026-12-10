"""What the bell counts of the expenses to pay (EXPENSE-F19): the confirmed ones still unpaid that fall due within the
reminder's days or are overdue, and the oldest due date; nothing while the reminder is off."""

import datetime as dt

import pytest
from live.errors import PermissionDenied

from apps.expense.tests.conftest import HUB_DB, ctx_for, make_expense, run

pytestmark = HUB_DB

COUNT = "expense.expense.count_due"
#: Saturday 14 November 2026, at noon in Madrid.
NOON = dt.datetime(2026, 11, 14, 11, 0, tzinfo=dt.UTC)


def reminder(**values):
    from apps.expense.models import Settings

    return Settings.objects.create(**{"remind_enabled": True, **values})


def unpaid(due: dt.date | None, **values):
    return make_expense(status="confirmed", paid=False, due_date=due, **values)


@pytest.fixture(autouse=True)
def november(at):
    at(("Europe/Madrid", NOON))


def test_nothing_is_counted_while_the_reminder_is_off():
    unpaid(dt.date(2026, 11, 10))
    assert run(COUNT).model_dump() == {"count": 0, "overdue": 0, "earliest": None}


def test_the_unpaid_falling_due_within_its_days_and_the_overdue_ones_count():
    reminder(remind_days=3)
    unpaid(dt.date(2026, 11, 10))
    unpaid(dt.date(2026, 11, 17))
    unpaid(dt.date(2026, 11, 18))
    unpaid(None)
    make_expense(status="confirmed", paid=True, due_date=dt.date(2026, 11, 12))
    make_expense(status="to_review", paid=False, due_date=dt.date(2026, 11, 11))
    assert run(COUNT).model_dump() == {"count": 2, "overdue": 1, "earliest": dt.date(2026, 11, 10)}


def test_with_no_days_only_what_falls_due_today_or_is_overdue_counts():
    reminder(remind_days=0)
    unpaid(dt.date(2026, 11, 14))
    unpaid(dt.date(2026, 11, 15))
    assert run(COUNT).model_dump() == {"count": 1, "overdue": 0, "earliest": dt.date(2026, 11, 14)}


def test_only_whoever_manages_the_expenses_is_reminded():
    reminder()
    with pytest.raises(PermissionDenied):
        run(COUNT, ctx=ctx_for("hub_accountant"))
    assert run(COUNT, ctx=ctx_for("hub_manager")).count == 0
