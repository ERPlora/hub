"""The days «Usage and plan» says (BASE-F40) are the business's: the figures are kept by UTC day, and a business born at
0:46 in Madrid read that it had been counted since the day before it existed (hub#3967)."""

import datetime as dt

import pytest
from django.utils import timezone

from base.tenancy.tests import hubs
from base.tests.test_plan_usage_figures import STARTER, did, on_plan, usage_of
from control.models.hubs import Hub
from control.models.usage import HubUsageDaily

pytestmark = pytest.mark.django_db(databases=hubs.HUB_DATABASES)

BORN = dt.datetime(2026, 12, 21, 23, 46, tzinfo=dt.UTC)
FIRST_NIGHT = dt.datetime(2026, 12, 22, 0, 15, tzinfo=dt.UTC)
UTC_DAY = BORN.date()


@pytest.fixture
def born_past_midnight(hub_a, monkeypatch):
    """A business of Madrid registered at 0:46 of the 22nd, looked at that morning, after its first night."""
    monkeypatch.setattr(timezone, "now", lambda: FIRST_NIGHT + dt.timedelta(hours=8))
    Hub.objects.filter(pk=hub_a.pk).update(created_at=BORN, timezone="Europe/Madrid")
    hub_a.refresh_from_db()
    on_plan(hub_a, STARTER)
    did(hub_a, UTC_DAY, requests=9, busy=6)
    HubUsageDaily.objects.create(hub=hub_a, day=UTC_DAY, s3_bytes=1, db_bytes=1, measured_at=FIRST_NIGHT)
    return hub_a


def days_of(hub) -> dict:
    usage = usage_of(hub)
    return {
        "requests": usage["requests"]["since"],
        "capacity": usage["connections"]["busy_since"],
        "files": usage["files"]["day"],
        "database": usage["database"]["day"],
        "activity": usage["activity"]["day"],
    }


def test_a_business_born_past_midnight_is_counted_and_measured_since_its_own_day(born_past_midnight):
    assert set(days_of(born_past_midnight).values()) == {"2026-12-22"}


def test_in_a_business_west_of_utc_the_night_is_still_the_evening_before(born_past_midnight):
    Hub.objects.filter(pk=born_past_midnight.pk).update(timezone="America/New_York")
    born_past_midnight.refresh_from_db()

    assert set(days_of(born_past_midnight).values()) == {"2026-12-21"}


def test_a_business_older_than_its_count_is_counted_since_that_utc_day_began(born_past_midnight):
    """Its first day counted began at midnight UTC, 1:00 of the same day in Madrid."""
    Hub.objects.filter(pk=born_past_midnight.pk).update(created_at=BORN - dt.timedelta(days=30))
    born_past_midnight.refresh_from_db()

    assert days_of(born_past_midnight)["requests"] == "2026-12-21"
