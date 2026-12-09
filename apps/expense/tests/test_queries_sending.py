"""When the task that emails the accountant has work (EXPENSE-F18): on the 1st after a period ends while the sending is
on, and when an email was left half-way."""

import datetime as dt
from zoneinfo import ZoneInfo

from apps.expense.tests.conftest import HUB_DB, as_system, run

pytestmark = HUB_DB

NEXT = "expense.period_email.next_due"
NOW = dt.datetime(2026, 11, 14, 11, 0, tzinfo=dt.UTC)


def settings(**values):
    from apps.expense.models import Settings

    values = {"send_enabled": True, "send_to": ["ana@gestoria.es"], "sending_since": NOW, **values}
    return Settings.objects.create(**values)


def test_no_work_while_the_sending_is_off(at):
    at(("Europe/Madrid", NOW))
    assert run(NEXT, {}, as_system()).at is None
    settings(send_enabled=False)
    assert run(NEXT, {}, as_system()).at is None


def test_the_work_is_at_midnight_of_the_1st_after_the_running_period_in_the_business_zone(at):
    at(("Europe/Madrid", NOW))
    settings(send_every="month")
    assert run(NEXT, {}, as_system()).at == dt.datetime(2026, 12, 1, tzinfo=ZoneInfo("Europe/Madrid"))


def test_an_email_nobody_took_is_work_ten_minutes_later(at):
    from apps.expense.models import PeriodEmail

    at(("Europe/Madrid", NOW))
    waiting = NOW - dt.timedelta(minutes=2)
    PeriodEmail.objects.create(
        period_from=dt.date(2026, 7, 1), period_to=dt.date(2026, 9, 30), to_address="ana@gestoria.es", status_at=waiting
    )
    assert run(NEXT, {}, as_system()).at == waiting + dt.timedelta(minutes=10)


def test_an_email_stuck_sending_is_work_thirty_minutes_later(at):
    from apps.expense.models import PeriodEmail

    at(("Europe/Madrid", NOW))
    started = NOW - dt.timedelta(minutes=2)
    PeriodEmail.objects.create(
        period_from=dt.date(2026, 7, 1),
        period_to=dt.date(2026, 9, 30),
        to_address="ana@gestoria.es",
        status="sending",
        status_at=started,
    )
    assert run(NEXT, {}, as_system()).at == started + dt.timedelta(minutes=30)
