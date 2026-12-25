"""Which tips of the list no longer change, because they went into the approved split of their day (TIP-F06, TIP-F11)."""

from django.db import connections
from django.test.utils import CaptureQueriesContext

from apps.tip.queries.late import shared_out
from apps.tip.models import Tip
from base.tenancy.context import current_alias

from .conftest import CARD, HUB_DB, add_tip, charge, run
from .test_policy import team
from .test_pools import EVERYONE, reopen, settle

__all__ = ["team"]

pytestmark = HUB_DB


def listed() -> dict[int, bool]:
    return {row.amount: row.shared_out for row in run("tip.tip.list", {}).rows}


def test_a_tip_of_an_approved_split_says_so_and_a_later_one_does_not(team):
    assert listed() == {600: False, 300: False}
    run("tip.rule.create", EVERYONE)
    settle()
    late = add_tip(200, "card", sale_id=str(charge(payments=CARD, staff_id=str(team["ana"].id)).id))
    assert late.shared_out is False
    assert listed() == {600: True, 300: True, 200: False}
    assert run("tip.tip.get", {"sale": team["sale"].number}).shared_out is True
    reopen()
    assert listed() == {600: False, 300: False, 200: False}


def test_a_page_asks_for_its_approved_days_once(team):
    tips = list(Tip.objects.all())
    assert len(tips) == 2
    with CaptureQueriesContext(connections[current_alias()]) as asked:
        shared_out(tips)
    assert len(asked) == 1
