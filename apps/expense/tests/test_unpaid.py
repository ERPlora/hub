"""What is still to pay and what is overdue: one rule, read on the business's clock, that the list's statuses, its figures,
the Panel and the bell share."""

import datetime as dt

from apps.expense.tests.conftest import HUB_DB, make_expense

pytestmark = HUB_DB

#: Half past midnight of Monday 14 December 2026 in Madrid, still Sunday the 13th in UTC.
AFTER_MIDNIGHT = dt.datetime(2026, 12, 13, 23, 30, tzinfo=dt.UTC)


def kept(status: str) -> set:
    from apps.expense.models import Expense
    from apps.expense.queries.unpaid import status_filter

    return set(Expense.objects.filter(status_filter(status)).values_list("id", flat=True))


def test_still_to_pay_is_confirmed_and_not_paid_whatever_its_date(at):
    at(("Europe/Madrid", AFTER_MIDNIGHT))
    old = make_expense(status="confirmed", paid=False, issue_date=dt.date(2020, 1, 1))
    undated = make_expense(status="confirmed", paid=False)
    make_expense(status="confirmed", paid=True)
    make_expense(status="to_review", paid=False)
    assert kept("unpaid") == {old.id, undated.id}


def test_overdue_is_still_to_pay_with_its_due_date_gone_on_the_business_s_day(at):
    at(("Europe/Madrid", AFTER_MIDNIGHT))
    yesterday = make_expense(status="confirmed", paid=False, due_date=dt.date(2026, 12, 13))
    make_expense(status="confirmed", paid=False, due_date=dt.date(2026, 12, 14))
    make_expense(status="confirmed", paid=False)
    make_expense(status="confirmed", paid=True, due_date=dt.date(2026, 12, 1))
    make_expense(status="to_review", paid=False, due_date=dt.date(2026, 12, 1))
    assert kept("overdue") == {yesterday.id}


def test_a_status_an_expense_keeps_filters_by_itself(at):
    at(("Europe/Madrid", AFTER_MIDNIGHT))
    review = make_expense(status="to_review")
    make_expense(status="confirmed")
    assert kept("to_review") == {review.id}
