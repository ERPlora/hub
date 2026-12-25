"""Live queries of the tips app and the events that re-run them after the COMMIT."""

from live.live_registry import live

from apps.tip.events import (
    DECLARATION_ADDED,
    PAYOUT_PAID,
    POOL_EVENTS,
    PAYMENT_METHOD_CREATED,
    RULE_EVENTS,
    SALE_COMPLETED,
    SALE_REFUNDED,
    SALE_SETTINGS_UPDATED,
    SALE_VOIDED,
    SETTINGS_UPDATED,
    SHIFT_EVENTS,
    TIP_EVENTS,
)

# A day approved or reopened changes which tips can still be adjusted.
live("tip.tip.list", on=[*TIP_EVENTS, *POOL_EVENTS])
# By its sale's number, a tip added to that sale changes which one is read.
live("tip.tip.get", on=[*TIP_EVENTS, *POOL_EVENTS])
# Its payment methods are Sales': a new one or one switched off changes what can be set.
live("tip.settings.get", on=[SETTINGS_UPDATED, PAYMENT_METHOD_CREATED, SALE_SETTINGS_UPDATED])
# What the charge proposes is the settings' suggestions of a payment method.
live("tip.suggestion.get", on=[SETTINGS_UPDATED, PAYMENT_METHOD_CREATED, SALE_SETTINGS_UPDATED])
# By shift, a working day clocked in, out or corrected in Time clock moves the tips from one line to another.
live("tip.report.get", on=[*TIP_EVENTS, *SHIFT_EVENTS])
# What is paid and pending to the caller moves with the rules, the approved days and the payouts too.
live("tip.report.mine", on=[*TIP_EVENTS, *RULE_EVENTS, *POOL_EVENTS, PAYOUT_PAID])
live("tip.policy.get", on=RULE_EVENTS)
live("tip.rule.get", on=RULE_EVENTS)
# The day's split: its tips, the declared cash, the rules, who clocked in and for how long, and the sales of tip-outs,
# which a sale voided or refunded whole leaves even when it had no tip.
live(
    "tip.policy.preview",
    on=[*TIP_EVENTS, DECLARATION_ADDED, *RULE_EVENTS, *SHIFT_EVENTS, SALE_COMPLETED, SALE_VOIDED, SALE_REFUNDED],
)
# Whether someone of the day was paid, which stops approving or reopening it, moves with the payouts and with whose its
# late tips are.
live("tip.pool.get", on=[*TIP_EVENTS, *POOL_EVENTS, PAYOUT_PAID])
# Without split rules each one's own tips are pending; with them, the approved days.
live("tip.payout.due", on=[*TIP_EVENTS, *RULE_EVENTS, *POOL_EVENTS, PAYOUT_PAID])
