"""Approving the split of a day and reopening it (TIP-F11): each person's share is fixed from the whole team's day, from
its first instant to the next day's, and while the day is approved its tips and declarations do not change."""

import dataclasses
import datetime as dt

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from live.errors import Conflict, PermissionDenied
from live.outbox import OutboxEvent

from apps.attendance.models import Record
from apps.tip.models import Payout, Pool, PoolShare, Tip
from apps.tip.queries.days import business_today, day_start
from base.queries.people import face_name
from base.tenancy.context import current_alias, use_hub

from .conftest import CARD, HUB_DB, B, add_tip, as_user, charge, ctx_for, member, run
from .test_policy import clocked, team
from .test_reactions import deliver

__all__ = ["team"]

pytestmark = HUB_DB

EVERYONE = {"name": "Everyone", "roles": [{"role": "Waiter"}, {"role": "Kitchen", "points": "0.5"}]}


def settle(day: dt.date | None = None, ctx=None):
    return run("tip.pool.settle", {"day": (day or business_today()).isoformat()}, ctx)


def reopen(day: dt.date | None = None, ctx=None):
    return run("tip.pool.reopen", {"day": (day or business_today()).isoformat()}, ctx)


def shares(pool) -> list[tuple]:
    return [(row.member_name, row.tips, row.declared, row.gives, row.receives, row.total) for row in pool.rows]


def events(name: str) -> list[dict]:
    return [event.payload for event in OutboxEvent.objects.filter(name=name).order_by("created_at", "id")]


def test_approving_a_day_fixes_each_one_s_share_and_says_so(team):
    run("tip.rule.create", EVERYONE)
    pool = settle()
    assert (pool.day, pool.settled, pool.settled_by) == (business_today(), True, "tester")
    assert shares(pool) == [
        ("Ana Ruiz", 600, 0, 600, 360, 360),
        ("Bea Ruiz", 0, 0, 0, 360, 360),
        ("Carlos Ruiz", 0, 0, 0, 180, 180),
    ]
    assert (pool.tips, pool.declared, pool.unassigned) == (900, 0, 0)
    assert run("tip.pool.get", {"day": business_today().isoformat()}) == pool
    assert events("tip.pool.settled") == [
        {"pool_id": str(pool.id), "day": business_today().isoformat(), "people": 3, "total": 900}
    ]


def test_what_is_fixed_does_not_follow_the_rules_changed_afterwards(team):
    run("tip.rule.create", EVERYONE)
    settle()
    run("tip.rule.update", {"rule": "Everyone", "roles": [{"role": "Waiter"}]})
    assert shares(run("tip.pool.get", {"day": business_today().isoformat()}))[2] == ("Carlos Ruiz", 0, 0, 0, 180, 180)


def test_a_day_not_approved_reads_as_such(team):
    pool = run("tip.pool.get", {"day": business_today().isoformat()})
    assert (pool.settled, pool.rows, pool.settled_at) == (False, [], None)


def test_the_day_runs_from_its_first_instant_to_the_next_day_s(team):
    """A tip recorded the last instant of the day is in it; one at midnight is of the next day."""
    run("tip.rule.create", EVERYONE)
    yesterday = business_today() - dt.timedelta(days=1)
    for person in (team["ana"], team["bea"], team["carlos"]):
        clocked(person, 4, day=yesterday)
    last, first = (add_tip(amount, "card", sale_id=str(team["sale"].id)) for amount in (1000, 70))
    Tip.objects.filter(pk=last.id).update(created_at=day_start(business_today()) - dt.timedelta(microseconds=1))
    Tip.objects.filter(pk=first.id).update(created_at=day_start(business_today()))
    assert settle(yesterday).tips == 1000
    assert settle().tips == 900 + 70


def test_the_whole_team_s_day_is_fixed_whoever_approves_it(team):
    """Whoever manages tips but may not see every working day nor every sale fixes the same shares as the owner."""
    run("tip.rule.create", {**EVERYONE, "tip_outs": [{"from_role": "Waiter", "to_role": "Kitchen", "percent": "10"}]})
    by_owner = run("tip.policy.preview", {})
    tips_only = dataclasses.replace(ctx_for("hub_manager"), permissions=frozenset({"tip.view_tip", "tip.manage"}))
    assert run("tip.policy.preview", {}, tips_only).rows == by_owner.rows
    assert [(row.member_id, row.total) for row in settle(ctx=tips_only).rows] == [
        (row.member_id, row.total) for row in by_owner.rows
    ]


def test_without_rules_there_is_nothing_to_approve(team):
    with pytest.raises(Conflict) as refused:
        settle()
    assert (refused.value.code, str(refused.value)) == (
        "tip.no_rules",
        "No distribution: each tip belongs to whoever served.",
    )
    assert Pool.objects.count() == 0


def test_a_day_is_approved_once_and_one_without_tips_is_not(team):
    run("tip.rule.create", EVERYONE)
    settle()
    with pytest.raises(Conflict) as again:
        settle()
    assert (again.value.code, str(again.value)) == ("tip.day_settled", "That day is already distributed.")
    with pytest.raises(Conflict) as empty:
        settle(business_today() - dt.timedelta(days=3))
    assert empty.value.code == "tip.day_without_tips"


def test_a_working_day_open_or_waiting_for_review_stops_the_approval(team):
    run("tip.rule.create", EVERYONE)
    open_one = run("attendance.record.clock_in", {"member_id": str(team["bea"].id)})
    with pytest.raises(Conflict) as refused:
        settle()
    assert (refused.value.code, str(refused.value)) == (
        "tip.shifts_not_closed",
        "Some working days of that day are not closed or are pending review: correct them in Time clock before "
        "approving.",
    )
    Record.objects.filter(pk=open_one.id).update(status=Record.Status.NEEDS_REVIEW)
    with pytest.raises(Conflict):
        settle()
    Record.objects.filter(pk=open_one.id).update(status=Record.Status.CLOSED, clock_out_at=timezone.now())
    assert settle().settled is True


def test_while_a_day_is_approved_its_tips_and_declarations_do_not_change(team, make_user):
    run("tip.rule.create", EVERYONE)
    user = make_user("bea", role="hub_employee")
    run("staff.member.update", {"id": str(team["bea"].id), "user_id": str(user.person.pk)})
    run("attendance.record.clock_in", {"member_id": str(team["bea"].id)})
    tip = Tip.objects.filter(member_id=team["ana"].id).get()
    run("attendance.record.clock_out", {"member_id": str(team["bea"].id)})
    settle()
    with pytest.raises(Conflict) as adding:
        add_tip(100, "card", sale_id=str(charge(payments=CARD, staff_id=str(team["ana"].id)).id))
    assert (adding.value.code, str(adding.value)) == (
        "tip.day_settled",
        "That day is already distributed: reopen it to add tips.",
    )
    for name, data in (("tip.tip.update", {"amount": 700}), ("tip.tip.void", {})):
        with pytest.raises(Conflict) as changing:
            run(name, {"id": str(tip.id), "reason": "typo", **data})
        assert str(changing.value) == "That day is already distributed: reopen it to change its tips."
    with pytest.raises(Conflict) as declaring:
        run("tip.declaration.add", {"amount": 500}, as_user(user))
    assert declaring.value.code == "tip.day_settled"
    reopen()
    assert run("tip.tip.update", {"id": str(tip.id), "amount": 700, "reason": "typo"}).amount == 700


def test_a_voided_sale_still_voids_its_tip_on_an_approved_day(team):
    run("tip.rule.create", EVERYONE)
    settle()
    run("sale.sale.void", {"sale_id": str(team["sale"].id), "reason": "wrong table"})
    deliver("sale.sale.voided")
    assert Tip.objects.get(sale_id=team["sale"].id).status == Tip.Status.VOIDED
    assert PoolShare.objects.count() == 3


def test_reopening_drops_what_was_fixed(team):
    run("tip.rule.create", EVERYONE)
    pool = settle()
    reopened = reopen()
    assert (reopened.settled, reopened.rows) == (False, [])
    assert (Pool.objects.count(), PoolShare.objects.count()) == (0, 0)
    assert events("tip.pool.reopened") == [{"pool_id": str(pool.id), "day": business_today().isoformat()}]
    with pytest.raises(Conflict) as not_settled:
        reopen()
    assert (not_settled.value.code, str(not_settled.value)) == ("tip.day_not_settled", "That day is not distributed.")


def test_a_day_with_a_payout_since_it_was_approved_is_not_reopened(team):
    run("tip.rule.create", EVERYONE)
    settle()
    run("tip.payout.add", {"member_id": str(team["carlos"].id), "way": "other"})
    with pytest.raises(Conflict) as refused:
        reopen()
    assert (refused.value.code, str(refused.value)) == ("tip.day_paid", "That day already has tips paid out.")


def test_only_whoever_manages_tips_approves_and_reopens(team):
    run("tip.rule.create", EVERYONE)
    with pytest.raises(PermissionDenied):
        settle(ctx=ctx_for("hub_employee"))
    settle(ctx=ctx_for("hub_manager"))
    with pytest.raises(PermissionDenied):
        reopen(ctx=ctx_for("hub_employee"))


def test_a_business_never_approves_the_day_of_another(team, hub_b):
    run("tip.rule.create", EVERYONE)
    settle()
    with use_hub(hub_b):
        assert Pool.objects.count() == 0
        assert run("tip.pool.get", {"day": business_today().isoformat()}, ctx_for(scope=B)).settled is False
    assert Pool.objects.count() == 1


@pytest.fixture
def yesterday(team):
    """Dani, a waiter who worked yesterday only, with a 500 card tip of yesterday; and yesterday approved."""
    day = business_today() - dt.timedelta(days=1)
    dani = member("Dani", role_id=str(team["ana"].role_id))
    clocked(dani, 4, day=day)
    tip = add_tip(500, "card", sale_id=str(charge(payments=CARD, staff_id=str(dani.id)).id))
    Tip.objects.filter(pk=tip.id).update(created_at=timezone.now() - dt.timedelta(days=1))
    run("tip.rule.create", EVERYONE)
    assert [row.member_name for row in settle(day).rows] == ["Dani Ruiz"]
    return {"day": day, "dani": dani, "tip": tip}


def test_only_a_payout_to_someone_of_that_day_stops_reopening_it(yesterday):
    settle()
    run("tip.payout.add", {"member_id": str(yesterday["dani"].id), "way": "other"})
    assert reopen().settled is False
    with pytest.raises(Conflict):
        reopen(yesterday["day"])


def test_adjusting_or_voiding_looks_at_the_day_of_the_tip_not_today(yesterday, team):
    with pytest.raises(Conflict) as refused:
        run("tip.tip.update", {"id": str(yesterday["tip"].id), "amount": 400, "reason": "typo"})
    assert str(refused.value) == "That day is already distributed: reopen it to change its tips."
    today_s = Tip.objects.filter(member_id=team["ana"].id).get()
    assert run("tip.tip.update", {"id": str(today_s.id), "amount": 700, "reason": "typo"}).amount == 700


def locked(queries, table: str) -> bool:
    return any(f'"{table}"' in query["sql"] and "FOR UPDATE" in query["sql"] for query in queries)


def test_reopening_and_paying_lock_the_same_people(team):
    """A payout still running holds its person: reopening their day waits for it, then sees it and is refused."""
    run("tip.rule.create", EVERYONE)
    settle()
    with CaptureQueriesContext(connections[current_alias()]) as reopening:
        reopen()
    assert locked(reopening.captured_queries, "tip_pool")
    assert locked(reopening.captured_queries, "staff_member")
    settle()
    with CaptureQueriesContext(connections[current_alias()]) as paying:
        run("tip.payout.add", {"member_id": str(team["carlos"].id), "way": "other"})
    assert locked(paying.captured_queries, "staff_member")


def test_a_payout_made_with_rules_does_not_stop_approving_the_days_after(yesterday):
    run("tip.payout.add", {"member_id": str(yesterday["dani"].id), "way": "other"})
    assert settle().settled is True


def pool_of(day: dt.date | None = None):
    return run("tip.pool.get", {"day": (day or business_today()).isoformat()})


def test_a_day_up_to_the_last_payout_without_rules_reads_as_paid(team):
    """Its tips were paid as whoever served's: the screen does not offer to approve it."""
    assert pool_of().paid is False
    run("tip.payout.add", {"member_id": str(team["ana"].id), "way": "other"})
    run("tip.rule.create", EVERYONE)
    assert (pool_of().settled, pool_of().paid) == (False, True)
    assert pool_of(business_today() - dt.timedelta(days=1)).paid is True
    assert pool_of(business_today() + dt.timedelta(days=1)).paid is False


def test_an_approved_day_reads_as_paid_once_someone_of_it_is_paid(yesterday, team):
    """The screen does not offer to reopen it; a payout to someone of another day does not count."""
    settle()
    assert (pool_of().paid, pool_of(yesterday["day"]).paid) == (False, False)
    run("tip.payout.add", {"member_id": str(team["carlos"].id), "way": "other"})
    assert (pool_of().paid, pool_of(yesterday["day"]).paid) == (True, False)


def test_each_fixed_share_says_the_person_s_role(team):
    run("tip.rule.create", EVERYONE)
    assert [(row.member_name, row.role_name) for row in settle().rows] == [
        ("Ana Ruiz", "Waiter"),
        ("Bea Ruiz", "Waiter"),
        ("Carlos Ruiz", "Kitchen"),
    ]


def test_who_approved_is_named_as_a_colleague_reads_them_never_by_their_username(team, make_user):
    run("tip.rule.create", EVERYONE)
    lucia = make_user("saas:0190f0f0-0000-7000-8000-0000000000aa")
    lucia.first_name, lucia.last_name = "Lucía", "Gil"
    lucia.save(update_fields=["first_name", "last_name"])
    settled_by = settle(ctx=as_user(lucia, "hub_manager")).settled_by
    assert settled_by == face_name(lucia)
    assert "saas:" not in settled_by
    assert pool_of().settled_by == settled_by


def test_a_payout_made_before_the_day_was_approved_does_not_stop_reopening_it(team):
    run("tip.payout.add", {"member_id": str(team["ana"].id), "way": "other"})
    Payout.objects.update(created_at=timezone.now() - dt.timedelta(days=2))
    run("tip.rule.create", EVERYONE)
    settle()
    assert pool_of().paid is False
    assert reopen().settled is False
