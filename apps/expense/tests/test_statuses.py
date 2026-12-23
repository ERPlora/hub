"""Where some expenses are in their reading, whatever the list shows: what the Expenses list follows of the files it just
uploaded, to take each out of its «Reading N of M» once it is read or discarded."""

import uuid

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.errors import PermissionDenied
from pydantic import ValidationError

from apps.expense.tests.conftest import HUB_DB, ctx_for, make_expense, run
from base.tenancy.context import current_alias, use_hub

pytestmark = HUB_DB

STATUSES = "expense.expense.statuses"


def statuses(ids, ctx=None) -> list[dict]:
    return run(STATUSES, {"ids": [str(each) for each in ids]}, ctx).model_dump()["rows"]


def test_says_the_status_of_each_expense_asked_for_in_the_order_asked():
    from apps.expense.models import Expense

    reading = make_expense(status=Expense.Status.READING)
    read = make_expense(status=Expense.Status.TO_REVIEW)
    confirmed = make_expense(status=Expense.Status.CONFIRMED)
    assert statuses([read.id, reading.id, confirmed.id]) == [
        {"id": read.id, "status": "to_review"},
        {"id": reading.id, "status": "reading"},
        {"id": confirmed.id, "status": "confirmed"},
    ]


def test_an_expense_that_no_longer_exists_has_no_status():
    from apps.expense.models import Expense

    gone = make_expense(status=Expense.Status.READING)
    gone_id = gone.id
    gone.delete()
    assert statuses([gone_id]) == [{"id": gone_id, "status": None}]


def test_whatever_the_dates_of_the_expenses():
    import datetime as dt

    from apps.expense.models import Expense

    long_ago = make_expense(status=Expense.Status.TO_REVIEW, issue_date=dt.date(2019, 3, 1))
    assert statuses([long_ago.id]) == [{"id": long_ago.id, "status": "to_review"}]


def test_asks_for_one_to_a_hundred_expenses():
    with pytest.raises(ValidationError):
        statuses([])
    with pytest.raises(ValidationError):
        statuses([uuid.uuid4() for _ in range(101)])


def test_whoever_sees_the_expenses_follows_them():
    from apps.expense.models import Expense

    reading = make_expense(status=Expense.Status.READING)
    assert statuses([reading.id], ctx_for("hub_accountant")) == [{"id": reading.id, "status": "reading"}]


def test_whoever_cannot_see_the_expenses_follows_none():
    with pytest.raises(PermissionDenied):
        statuses([uuid.uuid4()], ctx_for("hub_employee"))


def test_an_expense_of_business_a_does_not_exist_for_business_b(hub_b):
    from apps.expense.models import Expense
    from apps.expense.tests.conftest import B

    reading = make_expense(status=Expense.Status.READING)
    with use_hub(hub_b):
        assert statuses([reading.id], ctx_for(scope=B)) == [{"id": reading.id, "status": None}]


def test_is_no_tool_of_the_assistant_nor_a_route():
    from live.operations import INTERNAL, get

    op = get(STATUSES)
    assert op.ai is INTERNAL
    assert op.expose_api is False


def test_reads_the_expenses_once_however_many_it_follows():
    from apps.expense.models import Expense

    batch = [make_expense(status=Expense.Status.READING) for _ in range(5)]
    with CaptureQueriesContext(connections[current_alias()]) as asked:
        assert len(statuses([each.id for each in batch])) == 5
    assert len([query for query in asked if Expense._meta.db_table in query["sql"]]) == 1
