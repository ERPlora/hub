"""Events of the expense app (``expense.<entity>.<fact>``): recorded by services/, cited by live.py. They carry ids.

The one reaction is to its own upload: the outbox relay, in the worker, hands ``expense.expense.uploaded`` to
``expense.reading.start``, which sends the document to be read after its COMMIT, never in the request that uploaded it.
"""

from typing import Any

from live.context import Scope

from base.reactions import react_with

EXPENSE_UPLOADED = "expense.expense.uploaded"
EXPENSE_READ = "expense.expense.read"
EXPENSE_UPDATED = "expense.expense.updated"
EXPENSE_CONFIRMED = "expense.expense.confirmed"
EXPENSE_DISCARDED = "expense.expense.discarded"
EXPENSE_PAID = "expense.expense.paid"
SUPPLIER_CREATED = "expense.supplier.created"
SUPPLIER_UPDATED = "expense.supplier.updated"
SETTINGS_UPDATED = "expense.settings.updated"
PERIOD_EMAIL_SENT = "expense.period_email.sent"
PERIOD_EMAIL_FAILED = "expense.period_email.failed"

EXPENSE_EVENTS = [EXPENSE_UPLOADED, EXPENSE_READ, EXPENSE_UPDATED, EXPENSE_CONFIRMED, EXPENSE_DISCARDED, EXPENSE_PAID]
SUPPLIER_EVENTS = [SUPPLIER_CREATED, SUPPLIER_UPDATED]
PERIOD_EMAIL_EVENTS = [PERIOD_EMAIL_SENT, PERIOD_EMAIL_FAILED]
ALL = [*EXPENSE_EVENTS, *SUPPLIER_EVENTS, SETTINGS_UPDATED, *PERIOD_EMAIL_EVENTS]

#: Event → the operation of this app that reacts to it.
REACTIONS = {EXPENSE_UPLOADED: "expense.reading.start"}


def react(scope: Scope, name: str, payload: dict[str, Any]):
    """Run this app's reaction to the event ``name`` of ``scope`` as the system; ``None`` if it has none."""
    return react_with(REACTIONS, scope, name, payload)
