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
    ]


def test_an_uploaded_document_is_sent_to_be_read_by_a_command_of_the_app():
    assert events.REACTIONS == {"expense.expense.uploaded": "expense.reading.start"}
    assert all(registry[name].kind == "command" for name in events.REACTIONS.values())


def test_no_other_event_has_a_reaction():
    assert events.react(Scope("hub", "a"), "invoice.invoice.issued", {"id": "x"}) is None
