"""The cut-off of the till on the clock of the business, not the deployment's (hub#687)."""

import datetime as dt

import pytest
from django.utils import timezone, translation
from live.errors import Conflict

from apps.cash_register.models import Session
from apps.cash_register.queries.auto_close import last_cut_off
from apps.cash_register.tests.conftest import HUB_DB, open_session, run

pytestmark = HUB_DB

CANARY = "Atlantic/Canary"


@pytest.fixture
def in_canary(monkeypatch, in_business_a):
    """Business A in the Canaries, an hour behind the deployment's clock."""
    monkeypatch.setattr(in_business_a, "timezone", CANARY)


@pytest.mark.usefixtures("in_canary")
def test_the_last_cut_off_is_at_its_hour_on_the_businesss_clock():
    cut = last_cut_off(dt.datetime(2026, 11, 2, 12, 0, tzinfo=dt.UTC), dt.time(4, 0))
    assert cut == dt.datetime(2026, 11, 2, 4, 0, tzinfo=dt.UTC)


@pytest.mark.usefixtures("in_canary")
def test_the_refusal_past_the_cut_off_says_the_hour_the_business_set_as_its_reader_writes_it():
    session = open_session(10000)
    Session.objects.update(opened_at=timezone.now() - dt.timedelta(days=2))
    run("cash_register.settings.update", {"auto_close_enabled": True, "auto_close_time": "04:00"})
    with pytest.raises(Conflict) as refused:
        run("cash_register.session.closing_summary", {"closing_balance": 10000})
    assert refused.value.code == "cash_register.session_auto_close_due"
    assert refused.value.message == (
        f"Session {session.number} was due to close by itself at 4:00\u202fAM: open a new session (this one closes then)."
    )
    with translation.override("es"), pytest.raises(Conflict) as refused:
        run("cash_register.session.closing_summary", {"closing_balance": 10000})
    assert refused.value.message == (
        f"La sesión {session.number} debía cerrarse sola a las 4:00: abre una sesión nueva (esta se cierra entonces)."
    )


def test_a_session_opened_before_the_businesss_midnight_is_of_that_day(night_elsewhere):
    session = open_session(10000)
    assert (session.business_day, session.number) == (dt.date(2026, 11, 2), "S-261102-0001")


def test_a_business_that_changes_zone_never_repeats_a_session_number(across_a_change_of_zone):
    def open_and_close():
        number = open_session(10000).number
        run("cash_register.session.close", {"closing_balance": 10000})
        return number

    assert across_a_change_of_zone(open_and_close) == ["S-261102-0001", "S-261103-0001", "S-261102-0002"]
