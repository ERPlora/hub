"""The tables of the expense settings (EXPENSE-F18, EXPENSE-F19): one row of settings at most, with the factory values,
and one email per period and recipient."""

import datetime as dt

import pytest
from django.db import IntegrityError
from live.operations import atomic

from apps.expense.tests.conftest import HUB_DB

pytestmark = HUB_DB

OCTOBER = (dt.date(2026, 10, 1), dt.date(2026, 10, 31))


def test_the_business_has_one_row_of_settings_at_most():
    from apps.expense.models import Settings

    Settings.objects.create()
    with pytest.raises(IntegrityError), atomic():
        Settings.objects.create()


def test_the_factory_settings_send_nothing_and_remind_of_nothing():
    from apps.expense.models import Settings

    settings = Settings.objects.create()
    assert (settings.send_enabled, settings.send_to, settings.send_every, settings.sending_since) == (
        False,
        [],
        "quarter",
        None,
    )
    assert (settings.remind_enabled, settings.remind_days) == (False, 3)


def test_a_period_goes_once_to_each_recipient():
    from apps.expense.models import PeriodEmail

    first, last = OCTOBER
    PeriodEmail.objects.create(period_from=first, period_to=last, to_address="ana@gestoria.es")
    PeriodEmail.objects.create(period_from=first, period_to=last, to_address="luis@gestoria.es")
    with pytest.raises(IntegrityError), atomic():
        PeriodEmail.objects.create(period_from=first, period_to=last, to_address="ana@gestoria.es")


def test_a_new_period_email_waits_to_go():
    from apps.expense.models import PeriodEmail

    email = PeriodEmail.objects.create(period_from=OCTOBER[0], period_to=OCTOBER[1], to_address="ana@gestoria.es")
    assert (email.status, email.failure, email.sent_at) == ("queued", "", None)
    assert email.status_at is not None
