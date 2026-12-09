"""Reading the expense settings (EXPENSE-F18, EXPENSE-F19): the factory values until they are saved, when the next
sending to the accountant goes and of which period, and how the last one ended."""

import datetime as dt

import pytest
from live.errors import PermissionDenied

from apps.expense.tests.conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB

MADRID = "Europe/Madrid"
GET = "expense.settings.get"


def settings(**values):
    from apps.expense.models import Settings

    return Settings.objects.create(**values)


def sent(period_from, period_to, to_address, **values):
    from apps.expense.models import PeriodEmail

    return PeriodEmail.objects.create(period_from=period_from, period_to=period_to, to_address=to_address, **values)


def test_the_factory_values_until_the_business_saves_them():
    out = run(GET)
    assert (out.send_enabled, out.send_to, out.send_every, out.remind_enabled, out.remind_days) == (
        False,
        [],
        "quarter",
        False,
        3,
    )
    assert (out.updated_at, out.next_send, out.last_send, out.due) == (None, None, None, None)


def test_the_next_sending_is_the_day_after_the_running_period(at):
    at((MADRID, dt.datetime(2026, 11, 14, 11, 0, tzinfo=dt.UTC)))
    settings(send_enabled=True, send_to=["ana@gestoria.es"], sending_since=dt.datetime(2026, 11, 2, tzinfo=dt.UTC))
    out = run(GET).next_send
    assert (out.on, out.period_from, out.period_to) == (dt.date(2027, 1, 1), dt.date(2026, 10, 1), dt.date(2026, 12, 31))


def test_a_period_that_ended_while_sending_and_did_not_go_is_due_today(at):
    at((MADRID, dt.datetime(2026, 12, 1, 0, 30, tzinfo=dt.UTC)))
    settings(
        send_enabled=True,
        send_to=["ana@gestoria.es"],
        send_every="month",
        sending_since=dt.datetime(2026, 11, 2, tzinfo=dt.UTC),
    )
    out = run(GET).next_send
    assert (out.on, out.period_from, out.period_to) == (dt.date(2026, 12, 1), dt.date(2026, 11, 1), dt.date(2026, 11, 30))


def test_the_period_running_when_the_sending_started_goes_the_first(at):
    # Turned on in the middle of November, monthly: November goes on the 1st of December, October never.
    at((MADRID, dt.datetime(2026, 11, 14, 11, 0, tzinfo=dt.UTC)))
    settings(
        send_enabled=True,
        send_to=["ana@gestoria.es"],
        send_every="month",
        sending_since=dt.datetime(2026, 11, 14, 11, 0, tzinfo=dt.UTC),
    )
    out = run(GET).next_send
    assert (out.on, out.period_from) == (dt.date(2026, 12, 1), dt.date(2026, 11, 1))


def test_nothing_goes_while_the_sending_is_off():
    settings(send_enabled=False, send_to=["ana@gestoria.es"])
    assert run(GET).next_send is None


def test_the_last_sending_says_how_each_email_ended():
    october = (dt.date(2026, 10, 1), dt.date(2026, 12, 31))
    july = (dt.date(2026, 7, 1), dt.date(2026, 9, 30))
    sent(*july, "ana@gestoria.es", status="sent")
    sent(*october, "ana@gestoria.es", status="sent", sent_at=dt.datetime(2027, 1, 1, 0, 1, tzinfo=dt.UTC))
    sent(*october, "luis@gestoria.es", status="failed", failure="refused")
    out = run(GET).last_send
    assert (out.period_from, out.period_to) == october
    assert [(email.to_address, email.status, email.failure) for email in out.emails] == [
        ("ana@gestoria.es", "sent", ""),
        ("luis@gestoria.es", "failed", "refused"),
    ]


def test_with_the_reminder_on_it_says_how_many_are_due_now(at):
    from apps.expense.tests.conftest import make_expense

    at((MADRID, dt.datetime(2026, 11, 14, 11, 0, tzinfo=dt.UTC)))
    assert run(GET).due is None
    settings(remind_enabled=True, remind_days=3)
    make_expense(status="confirmed", paid=False, due_date=dt.date(2026, 11, 10))
    make_expense(status="confirmed", paid=False, due_date=dt.date(2026, 11, 16))
    assert run(GET).due.model_dump() == {"count": 2, "overdue": 1, "earliest": dt.date(2026, 11, 10)}


def test_the_employee_does_not_read_them_and_the_accountant_does():
    with pytest.raises(PermissionDenied):
        run(GET, ctx=ctx_for("hub_employee"))
    assert run(GET, ctx=ctx_for("hub_accountant")).send_every == "quarter"
