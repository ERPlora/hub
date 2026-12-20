"""Paying the team their tips (TIP-F12): what is pending for each person (what is left to them on each approved day,
less the cash they declared and already hold, and their own tips of the days not approved on which those were theirs:
without rules, or up to the last payout made without rules; less what was paid) and the payout, in cash out of the open
drawer or another way."""

import datetime as dt

import pytest
from django.utils import timezone
from live.errors import Conflict, PermissionDenied
from live.outbox import OutboxEvent
from pydantic import ValidationError

from apps.cash_register.models import Movement
from apps.tip.models import Payout, Tip
from apps.tip.queries.days import business_today
from base.tenancy.context import use_hub

from .conftest import CARD, HUB_DB, B, add_tip, as_user, charge, ctx_for, run
from .test_policy import team

__all__ = ["team"]

pytestmark = HUB_DB

EVERYONE = {"name": "Everyone", "roles": [{"role": "Waiter"}, {"role": "Kitchen", "points": "0.5"}]}


def pending(member_id=None, ctx=None):
    return run("tip.payout.due", {"member_id": str(member_id)} if member_id else {}, ctx)


def owed(shown) -> list[tuple]:
    return [(row.member_name, row.owed, row.paid, row.pending) for row in shown.rows]


def pay(person, ctx=None, **data):
    return run("tip.payout.add", {"member_id": str(person.id), **data}, ctx)


def settled_today():
    run("tip.rule.create", EVERYONE)
    run("tip.pool.settle", {"day": business_today().isoformat()})


def test_what_is_pending_is_what_each_one_was_left_on_the_approved_days(team):
    assert owed(pending()) == [("Ana Ruiz", 600, 0, 600)]  # no rules yet: each one's own tips
    run("tip.rule.create", EVERYONE)
    assert owed(pending()) == []  # with rules, a day not approved is nobody's yet
    run("tip.pool.settle", {"day": business_today().isoformat()})
    shown = pending()
    assert owed(shown) == [("Ana Ruiz", 360, 0, 360), ("Bea Ruiz", 360, 0, 360), ("Carlos Ruiz", 180, 0, 180)]
    assert shown.pending == 900
    one = pending(team["bea"].id)
    assert (owed(one), one.pending) == ([("Bea Ruiz", 360, 0, 360)], 360)


def test_the_cash_one_declared_is_already_in_their_hands(team, make_user):
    user = make_user("bea", role="hub_employee")
    run("staff.member.update", {"id": str(team["bea"].id), "user_id": str(user.person.pk)})
    run("tip.declaration.add", {"amount": 100}, as_user(user))
    settled_today()
    assert owed(pending(team["bea"].id)) == [("Bea Ruiz", 300, 0, 300)]


def test_a_payout_in_cash_leaves_the_open_drawer_as_tips_paid_out(team):
    settled_today()
    paid = pay(team["carlos"])
    assert (paid.member_name, paid.amount, paid.way, paid.pending) == ("Carlos Ruiz", 180, "cash", 0)
    line = Movement.objects.get(app="tip", type="out")
    assert (line.amount, line.method_type, line.description) == (180, "cash", "Carlos Ruiz")
    assert Payout.objects.get().session_id == line.session_id
    assert [event.payload for event in OutboxEvent.objects.filter(name="tip.payout.paid")] == [
        {"payout_id": str(paid.id), "member_id": str(team["carlos"].id), "amount": 180, "way": "cash"}
    ]
    assert owed(pending(team["carlos"].id)) == [("Carlos Ruiz", 180, 180, 0)]


def test_a_payout_another_way_leaves_the_drawer_alone_and_can_be_part_of_what_is_pending(team):
    settled_today()
    paid = pay(team["ana"], amount=100, way="other")
    assert (paid.amount, paid.way, paid.pending, paid.session_id) == (100, "other", 260, None)
    assert not Movement.objects.filter(app="tip", type="out").exists()


def test_nothing_is_paid_beyond_what_is_pending(team):
    settled_today()
    for person, amount in ((team["bea"], 361), (team["ana"], None)):
        if amount is None:
            pay(person, way="other")
        with pytest.raises(Conflict) as refused:
            pay(person, way="other", **({"amount": amount} if amount else {}))
        assert (refused.value.code, str(refused.value)) == (
            "tip.payout_over_pending",
            "You cannot pay more than what is pending.",
        )
        # Said under the amount: correcting it takes the reason away.
        assert refused.value.fields == {"amount": "You cannot pay more than what is pending."}
    assert Payout.objects.count() == 1


def test_in_cash_with_no_open_drawer_nothing_is_paid(team):
    settled_today()
    session = run("cash_register.session.current", {}).session
    run("cash_register.session.close", {"session_id": str(session.id), "closing_balance": 10000})
    with pytest.raises(Conflict) as refused:
        pay(team["ana"])
    assert (refused.value.code, str(refused.value)) == (
        "tip.cash_register_closed",
        "The cash register is closed: open a cash session to pay in cash.",
    )
    # It is about how the tips are paid: the window says it there and takes it away once another way is chosen.
    assert refused.value.fields == {"way": "The cash register is closed: open a cash session to pay in cash."}
    assert Payout.objects.count() == 0
    assert pay(team["ana"], way="other").amount == 360


def test_without_rules_each_one_is_paid_their_own_tips(team):
    assert pay(team["ana"]).amount == 600
    assert owed(pending()) == [("Ana Ruiz", 600, 600, 0)]


def test_a_payout_names_someone_of_the_team_and_an_amount_above_zero(team):
    with pytest.raises(Conflict) as nobody:
        run("tip.payout.add", {"member_id": "01934f6c-0000-7000-8000-000000000000"})
    assert nobody.value.code == "tip.member_not_found"
    with pytest.raises(ValidationError):
        pay(team["ana"], amount=0)


def test_only_whoever_manages_tips_pays_and_reads_what_is_pending(team):
    employee = ctx_for("hub_employee")
    with pytest.raises(PermissionDenied):
        pending(ctx=employee)
    with pytest.raises(PermissionDenied):
        pay(team["ana"], ctx=employee, way="other")
    assert pay(team["ana"], ctx=ctx_for("hub_manager"), way="other").amount == 600


def test_a_business_never_pays_out_what_is_another_s(team, hub_b):
    with use_hub(hub_b):
        in_b = ctx_for(scope=B)
        assert pending(ctx=in_b).rows == []
        someone = run("staff.member.create", {"first_name": "Eva", "last_name": "B"}, in_b)
        with pytest.raises(Conflict):
            pay(someone, ctx=in_b, way="other")
    assert owed(pending()) == [("Ana Ruiz", 600, 0, 600)]


def test_without_rules_only_the_active_tips_are_pending(team):
    voided = run("tip.tip.add", {"amount": 250, "method": "card", "sale_id": str(team["sale"].id)})
    run("tip.tip.void", {"id": str(voided.id), "reason": "wrong sale"})
    assert owed(pending()) == [("Ana Ruiz", 600, 0, 600)]


def test_an_approved_day_counts_once_even_when_the_rules_are_gone(team):
    settled_today()
    run("tip.rule.delete", {"rule": "Everyone"})
    assert owed(pending(team["ana"].id)) == [("Ana Ruiz", 360, 0, 360)]


def test_tips_paid_without_rules_stay_theirs_when_the_first_rule_comes(team):
    """Paid as whoever served's, those days are not split afterwards: nobody is left owing."""
    assert pay(team["ana"], way="other").amount == 600
    run("tip.rule.create", EVERYONE)
    assert owed(pending()) == [("Ana Ruiz", 600, 600, 0)]
    add_tip(100, "card", sale_id=str(team["sale"].id))
    assert owed(pending()) == [("Ana Ruiz", 700, 600, 100)]
    with pytest.raises(Conflict) as refused:
        run("tip.pool.settle", {"day": business_today().isoformat()})
    assert (refused.value.code, str(refused.value)) == ("tip.day_paid", "That day already has tips paid out.")
    run("tip.rule.delete", {"rule": "Everyone"})
    assert owed(pending()) == [("Ana Ruiz", 700, 600, 100)]


def _computer_clock_at(text: str) -> type[dt.datetime]:
    """The computer's clock, the one Django's ``timezone.now()`` reads, standing at ``text`` in UTC."""
    instant = dt.datetime.fromisoformat(text).replace(tzinfo=dt.UTC)

    class Standing(dt.datetime):
        @classmethod
        def now(cls, tz=None):
            return instant.astimezone(tz)

    return Standing


@pytest.fixture
def computer_clock(monkeypatch):
    """The computer's clock one second before midnight in Madrid; calling it takes the clock past midnight."""
    monkeypatch.setattr(timezone, "datetime", _computer_clock_at("2026-12-17T22:59:59"))
    return lambda: monkeypatch.setattr(timezone, "datetime", _computer_clock_at("2026-12-17T23:00:01"))


def test_the_days_after_the_last_payout_without_rules_wait_for_their_approval(computer_clock, team):
    """The team clocked in before midnight in Madrid and the body runs after it, as in a run of the merge queue: the
    tests read the clock they are given, never the computer's, so the day approved is still the one of the team."""
    computer_clock()
    yesterday = timezone.now() - dt.timedelta(days=1)
    Tip.objects.update(created_at=yesterday)
    pay(team["ana"], way="other")
    Payout.objects.update(created_at=yesterday)
    add_tip(200, "card", sale_id=str(charge(payments=CARD, staff_id=str(team["ana"].id)).id))
    run("tip.rule.create", EVERYONE)
    assert owed(pending()) == [("Ana Ruiz", 600, 600, 0)]
    run("tip.pool.settle", {"day": business_today().isoformat()})
    assert owed(pending()) == [("Ana Ruiz", 680, 600, 80), ("Bea Ruiz", 80, 0, 80), ("Carlos Ruiz", 40, 0, 40)]


def test_the_total_to_pay_leaves_out_who_declared_more_than_was_left_to_them(team, make_user):
    user = make_user("bea", role="hub_employee")
    run("staff.member.update", {"id": str(team["bea"].id), "user_id": str(user.person.pk)})
    run("tip.declaration.add", {"amount": 2000}, as_user(user))
    settled_today()
    shown = pending()
    assert owed(shown) == [("Ana Ruiz", 1160, 0, 1160), ("Bea Ruiz", -840, 0, -840), ("Carlos Ruiz", 580, 0, 580)]
    assert shown.pending == 1160 + 580
