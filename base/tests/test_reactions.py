"""An app's reaction to another app's event: the operation its table names, run as the system in the event's scope with
its input read from the event's payload; nothing for an event the table does not name."""

from live.context import Scope
from live.operations import get
from ninja import Schema

from base import reactions, relay

SCOPE = Scope("hub", "tenant-a")


class MergedIn(Schema):
    id: str


def test_the_named_operation_runs_as_the_system_with_the_payload_as_its_input(monkeypatch):
    ran = []

    class Operation:
        input = MergedIn

        def __call__(self, ctx, data):
            ran.append((ctx, data))
            return "done"

    monkeypatch.setattr(reactions, "get", {"shop.card.reassign": Operation()}.__getitem__)
    table = {"customer.customer.merged": "shop.card.reassign"}
    answer = reactions.react_with(table, SCOPE, "customer.customer.merged", {"id": "card-1", "other": "ignored"})
    [(ctx, data)] = ran
    assert answer == "done"
    assert (ctx.scope, ctx.actor, "*" in ctx.permissions) == (SCOPE, "system", True)
    assert data == MergedIn(id="card-1")


def test_an_event_the_table_does_not_name_runs_nothing(monkeypatch):
    monkeypatch.setattr(reactions, "get", lambda name: (_ for _ in ()).throw(AssertionError(name)))
    assert reactions.react_with({"customer.customer.merged": "shop.card.reassign"}, SCOPE, "sale.sale.paid", {}) is None


def test_a_reaction_input_reads_what_it_declares_and_ignores_the_rest():
    class ChargedIn(reactions.Reaction):
        order_id: str

    assert ChargedIn.model_validate({"order_id": "o-1", "appointment_id": None}) == ChargedIn(order_id="o-1")


def test_every_reaction_to_another_apps_event_ignores_what_it_does_not_read():
    """hub#4765: Sales' notice of a check charged in full gained the check's appointment, and Tables' reaction, whose
    input refused any field it did not declare, failed on every delivery: the table stayed occupied. The app that
    records an event may add to its payload; the apps that react to it read only what they need."""
    strict = [
        f"{label}: {event} -> {name}"
        for label, module in sorted(relay._events_modules().items())
        for event, name in module.REACTIONS.items()
        # «*» hands the whole event to Flows' input, and an app's own events are written by the same app.
        if event != relay.ALL_EVENTS and not event.startswith(f"{label}.")
        if get(name).input.model_config.get("extra") == "forbid"
    ]
    assert strict == []
