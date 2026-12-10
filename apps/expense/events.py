"""Events of the expense app (``expense.<entity>.<fact>``): recorded by services/, cited by live.py. They carry ids.

Its reactions are to its own events: the outbox relay, in the worker, hands ``expense.expense.uploaded`` to
``expense.reading.start``, which sends the document to be read after its COMMIT, never in the request that uploaded it;
and an expense read, changed, confirmed or discarded to ``expense.charge.match``, which matches the bank charges.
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
STATEMENT_IMPORTED = "expense.statement.imported"
STATEMENT_DELETED = "expense.statement.deleted"
CHARGE_UPDATED = "expense.charge.updated"
STATEMENT_UPLOADED = "expense.statement.uploaded"
STATEMENT_READ = "expense.statement.read"
SETTINGS_UPDATED = "expense.settings.updated"
PERIOD_EMAIL_SENT = "expense.period_email.sent"
PERIOD_EMAIL_FAILED = "expense.period_email.failed"

EXPENSE_EVENTS = [EXPENSE_UPLOADED, EXPENSE_READ, EXPENSE_UPDATED, EXPENSE_CONFIRMED, EXPENSE_DISCARDED, EXPENSE_PAID]
SUPPLIER_EVENTS = [SUPPLIER_CREATED, SUPPLIER_UPDATED]
PERIOD_EMAIL_EVENTS = [PERIOD_EMAIL_SENT, PERIOD_EMAIL_FAILED]
BANK_EVENTS = [STATEMENT_IMPORTED, STATEMENT_DELETED, CHARGE_UPDATED, STATEMENT_UPLOADED, STATEMENT_READ]
ALL = [*EXPENSE_EVENTS, *SUPPLIER_EVENTS, SETTINGS_UPDATED, *PERIOD_EMAIL_EVENTS, *BANK_EVENTS]

#: Event → the operation of this app that reacts to it.
REACTIONS = {
    EXPENSE_UPLOADED: "expense.reading.start",
    STATEMENT_UPLOADED: "expense.statement.read_start",
    **dict.fromkeys((EXPENSE_READ, EXPENSE_UPDATED, EXPENSE_CONFIRMED, EXPENSE_DISCARDED), "expense.charge.match"),
}


def choices() -> dict:
    """The data of its events that only take the values of a list, by event, with the words of each (FLOW-F10)."""
    from .models import PeriodEmail  # the models are not loaded yet when this module is

    return {PERIOD_EMAIL_FAILED: {"failure": PeriodEmail.Failure}}


def react(scope: Scope, name: str, payload: dict[str, Any]):
    """Run this app's reaction to the event ``name`` of ``scope`` as the system; ``None`` if it has none."""
    return react_with(REACTIONS, scope, name, payload)
