"""A business day of tips runs from its first instant to the next day's on the business's clock, whatever the server's."""

import datetime as dt

from django.utils import timezone

from apps.tip.models import Tip
from apps.tip.queries.days import active_tips, business_today, day_of, day_start
from base.business import business_zone

from .conftest import AT_BOTH_INSTANTS, HUB_DB, run, with_cash

pytestmark = [HUB_DB, AT_BOTH_INSTANTS]


def test_today_and_its_first_instant_are_on_the_business_s_clock():
    today = timezone.localdate(timezone=business_zone())
    assert business_today() == today
    assert day_start(today) == dt.datetime.combine(today, dt.time.min, tzinfo=business_zone())


def test_the_active_tips_of_a_day_are_those_recorded_from_its_first_instant_to_the_next_day_s():
    with_cash()
    run("cash_register.settings.update", {"enable_cash_register": False})
    today = business_today()
    at = {
        "before": day_start(today) - dt.timedelta(microseconds=1),
        "first": day_start(today),
        "last": day_start(today + dt.timedelta(days=1)) - dt.timedelta(microseconds=1),
        "after": day_start(today + dt.timedelta(days=1)),
    }
    tips = {name: run("tip.tip.add", {"amount": 100, "pool": True}) for name in [*at, "voided"]}
    for name, when in at.items():
        Tip.objects.filter(pk=tips[name].id).update(created_at=when)
    run("tip.tip.void", {"id": str(tips["voided"].id), "reason": "typo"})
    assert set(active_tips(today, today).values_list("id", flat=True)) == {tips["first"].id, tips["last"].id}


def test_a_moment_falls_on_the_business_day_of_the_business_s_clock():
    """As the database gives it, in UTC: midnight in Madrid is still the evening before there."""
    today = business_today()
    midnight = day_start(today).astimezone(dt.UTC)
    assert day_of(midnight) == today
    assert day_of(midnight - dt.timedelta(microseconds=1)) == today - dt.timedelta(days=1)
