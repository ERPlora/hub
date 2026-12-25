"""Live queries of the tips app: which events re-run which query, and a write in one business is announced to it
alone, after its COMMIT."""

from live.live_registry import live_registry
from live.operations import get
from live.outbox import channel_for

from apps.flow.tests.test_relay import heard, listen
from base.tenancy.context import use_hub

from .conftest import HUB_DB_COMMITTED, A, B, ctx_for, run, with_cash

__all__ = ["listen"]

TIPS = ["tip.tip.added", "tip.tip.adjusted", "tip.tip.voided"]
RULES = ["tip.rule.created", "tip.rule.updated", "tip.rule.deleted"]
POOLS = ["tip.pool.settled", "tip.pool.reopened"]


def tip_queries():
    return {name: on for name, on in live_registry.subscribable.items() if name.startswith("tip.")}


def test_the_registry_is_valid():
    assert live_registry.check() == []


def test_each_query_and_its_events():
    assert tip_queries() == {
        # A day approved or reopened changes which tips can still be adjusted.
        "tip.tip.list": [*TIPS, *POOLS],
        "tip.tip.get": [*TIPS, *POOLS],
        # Its payment methods are Sales': a new one or one switched off changes what can be set.
        "tip.settings.get": ["tip.settings.updated", "sale.payment_method.created", "sale.settings.updated"],
        # What the charge proposes is the settings' suggestions of a payment method.
        "tip.suggestion.get": ["tip.settings.updated", "sale.payment_method.created", "sale.settings.updated"],
        # By shift, a working day of Time clock moves the tips from one line to another.
        "tip.report.get": [
            *TIPS,
            "attendance.record.clocked_in",
            "attendance.record.clocked_out",
            "attendance.record.corrected",
        ],
        # What is paid and pending to the caller moves with the rules, the approved days and the payouts too.
        "tip.report.mine": [*TIPS, *RULES, *POOLS, "tip.payout.paid"],
        "tip.policy.get": RULES,
        "tip.rule.get": RULES,
        # The day's split: its tips, the declared cash, the rules, the working days and the sales of tip-outs (a sale
        # voided or refunded whole stops counting, with a tip of its own or without one).
        "tip.policy.preview": [
            *TIPS,
            "tip.declaration.added",
            *RULES,
            "attendance.record.clocked_in",
            "attendance.record.clocked_out",
            "attendance.record.corrected",
            "sale.sale.completed",
            "sale.sale.voided",
            "sale.sale.refunded",
        ],
        # Whether someone of the day was paid, which stops approving or reopening it, moves with the payouts and with whose
        # its late tips are.
        "tip.pool.get": [*TIPS, *POOLS, "tip.payout.paid"],
        # Without split rules each one's own tips are pending; with them, the approved days.
        "tip.payout.due": [*TIPS, *RULES, *POOLS, "tip.payout.paid"],
    }


def test_every_live_query_has_a_permission():
    for name in tip_queries():
        assert get(name).permission, name


@HUB_DB_COMMITTED
def test_a_tip_recorded_in_business_b_is_announced_to_b_only(listen, hub_b):
    # Committed data of another test may have left a business without its cash method: each one is ready on its own.
    with_cash()
    with use_hub(hub_b):
        with_cash(ctx_for(scope=B))
    on_a, on_b = listen(A), listen(B)
    with use_hub(hub_b):
        run("cash_register.settings.update", {"enable_cash_register": False}, ctx_for(scope=B))
        heard(on_b)
        run("tip.tip.add", {"amount": 500, "pool": True}, ctx_for(scope=B))
    assert heard(on_b) == {"tip.tip.added"}
    assert heard(on_a, timeout=0.3) == set()
    # Positive control: the same listener of A does hear a tip recorded in A.
    run("cash_register.settings.update", {"enable_cash_register": False})
    run("tip.tip.add", {"amount": 300, "pool": True})
    assert "tip.tip.added" in heard(on_a)
    assert channel_for(A) != channel_for(B)
