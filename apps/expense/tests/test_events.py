"""The expense app's events, and its one reaction: a document uploaded is sent to be read by the worker, never in the
request that uploaded it."""

from live.context import Scope
from live.operations import registry

from apps.expense import events


def test_the_events_of_the_app():
    assert events.ALL == [
        "expense.expense.uploaded",
        "expense.expense.read",
        "expense.expense.updated",
        "expense.expense.confirmed",
        "expense.expense.discarded",
        "expense.expense.paid",
        "expense.supplier.created",
        "expense.supplier.updated",
        "expense.settings.updated",
        "expense.period_email.sent",
        "expense.period_email.failed",
        "expense.statement.imported",
        "expense.statement.deleted",
        "expense.charge.updated",
        "expense.statement.uploaded",
        "expense.statement.read",
    ]


def test_an_uploaded_document_is_sent_to_be_read_by_a_command_of_the_app():
    assert events.REACTIONS["expense.expense.uploaded"] == "expense.reading.start"
    assert events.REACTIONS["expense.statement.uploaded"] == "expense.statement.read_start"
    assert all(registry[name].kind == "command" for name in events.REACTIONS.values())


def test_an_expense_read_changed_confirmed_or_discarded_matches_the_bank_charges():
    assert {name: op for name, op in events.REACTIONS.items() if not name.endswith(".uploaded")} == {
        "expense.expense.read": "expense.charge.match",
        "expense.expense.updated": "expense.charge.match",
        "expense.expense.confirmed": "expense.charge.match",
        "expense.expense.discarded": "expense.charge.match",
    }


def test_no_other_event_has_a_reaction():
    assert events.react(Scope("hub", "a"), "invoice.invoice.issued", {"id": "x"}) is None
