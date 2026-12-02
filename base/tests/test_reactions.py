"""An app's reaction to another app's event: the operation its table names, run as the system in the event's scope with
its input read from the event's payload; nothing for an event the table does not name."""

from live.context import Scope
from ninja import Schema

from base import reactions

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
