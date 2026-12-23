"""Events of the cash register app (``cash_register.<entity>.<fact>``) and its reactions: none.

services/ records them in the outbox, in the command's transaction; live.py names the ones that re-run
each live query. Each event carries only what the WORKBOOK's «Lo que avisa» lists.

No reactions: the sale lines of a shift are read from sale (its requirement) when they are looked at, so
a charge, a void or a refund is in the open shift at once without depending on the outbox relay (the
worker's ``base/relay.py`` skips this app: ``REACTIONS`` is empty), and none is lost if an event never
arrives. Sale's events only re-run the drawer's live queries (``SALE_EVENTS``).
"""

from typing import Any

from live.context import Scope, system_context
from live.meta import module_configs
from live.operations import get

SETTINGS_UPDATED = "cash_register.settings.updated"
REGISTER_CREATED = "cash_register.register.created"
REGISTER_UPDATED = "cash_register.register.updated"
SESSION_OPENED = "cash_register.session.opened"
SESSION_CLOSED = "cash_register.session.closed"
MOVEMENT_ADDED = "cash_register.movement.added"
COUNT_ADDED = "cash_register.count.added"

ALL = [
    SETTINGS_UPDATED,
    REGISTER_CREATED,
    REGISTER_UPDATED,
    SESSION_OPENED,
    SESSION_CLOSED,
    MOVEMENT_ADDED,
    COUNT_ADDED,
]

#: The amounts its events bring (a session's balances and difference, a movement, a count), in cents of the
#: business's currency: an automation says them as money in what a person reads.
AMOUNTS = frozenset({"opening_balance", "expected_balance", "closing_balance", "difference", "amount", "total"})

# The Sales app's events (its WORKBOOK fixes them): a charge, a void and a refund change the open shift.
SALE_COMPLETED = "sale.sale.completed"
SALE_VOIDED = "sale.sale.voided"
SALE_REFUNDED = "sale.sale.refunded"
# A document issued after its charge gives the sale its number: only the lines that name it change.
SALE_INVOICED = "sale.sale.invoiced"
SALE_EVENTS = [SALE_COMPLETED, SALE_VOIDED, SALE_REFUNDED]

#: What re-runs the sessions and their figures, and with them the Home's panels: an opening, a close, a movement and
#: Sales' lines; the settings (the blind count decides who reads the expected) and a drawer's name, shown on its sessions.
SESSION_EVENTS = [
    SESSION_OPENED,
    SESSION_CLOSED,
    MOVEMENT_ADDED,
    *SALE_EVENTS,
    SETTINGS_UPDATED,
    REGISTER_UPDATED,
]

#: What changes what is still pending at the close (the shift review): Sales' open checks, the kitchen tickets not
#: served and the prints that did not come out. Kitchen and Printing are no requirement: their events, by their names.
PENDING_EVENTS = [
    "sale.order.opened",
    "sale.order.changed",
    "sale.order.fired",
    "sale.order.completed",
    "sale.order.voided",
    "sale.order.merged",
    "sale.order.relabeled",
    "sale.order.line_removed",
    "sale.order.line_voided",
    "kitchen.ticket.received",
    "kitchen.ticket.created",
    "kitchen.ticket.started",
    "kitchen.ticket.ready",
    "kitchen.ticket.served",
    "kitchen.ticket.recalled",
    "kitchen.ticket.cancelled",
    "kitchen.ticket.deleted",
    "kitchen.ticket.updated",
    "kitchen.ticket.reprinted",
    "kitchen.item.bumped",
    "kitchen.item.recalled",
    "kitchen.item.voided",
    "kitchen.routing.changed",
    "kitchen.settings.updated",
    "printing.job.queued",
    "printing.job.claimed",
    "printing.job.printed",
    "printing.job.failed",
    "printing.job.outcome_unknown",
    "printing.job.retried",
    "printing.job.cancelled",
    "printing.job.pruned",
]

#: Event of another app → the operation of this app that reacts to it: none (see above).
REACTIONS: dict[str, str] = {}


def choices() -> dict:
    """The data of its events that only take the values of a list, by event, with the words of each (FLOW-F10)."""
    from apps.sale.models.payment_methods import PaymentMethod  # the models are not loaded yet when this module is

    from .models import Count, Movement

    # An app that writes in the drawer (Tips) requires this one.
    writers = [(config.label, config.verbose_name) for config in module_configs() if "cash_register" in config.requires]
    return {
        MOVEMENT_ADDED: {"type": Movement.Type, "method_type": PaymentMethod.Type, "app": writers},
        COUNT_ADDED: {"type": Count.Type},
    }


def react(scope: Scope, name: str, payload: dict[str, Any]):
    """Run this app's reaction to the event ``name`` of ``scope``; ``None``: it reacts to none."""
    operation_name = REACTIONS.get(name)
    if operation_name is None:
        return None
    reaction = get(operation_name)
    return reaction(system_context(scope), reaction.input.model_validate(payload))
