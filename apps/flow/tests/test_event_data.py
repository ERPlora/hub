"""A datum the event that starts an automation does not bring is said when it is saved, beside where it is read
(FLOW-F10, FLOW-F11, hub#4828): switched from «a sale is charged» to «a customer card is created», a condition on the
payment method never held and the automation never started, and a question reached whoever answers with a gap, while
the save said «Saved.». What an event brings is known from the last time it really happened in the business: while it
has not happened there, nothing is said."""

import pytest
from django.utils import translation
from live.errors import InvalidPayload
from live.models import OutboxEvent

from apps.flow.models import Flow
from base.tenancy.context import use_hub

from .conftest import A, HUB_DB, ctx_for, make_flow, run

pytestmark = HUB_DB

CREATED = "customer.customer.created"
CHARGED = "sale.sale.completed"
#: What a customer card brings: neither a payment method nor a total, and an address that may come empty.
CARD = {"id": "01a2b152-6555-7050-b3b0-5910643888dc", "name": "Ana", "address": None}
#: What a charge brings.
SALE = {"sale_id": "01a2b152-6555-7050-b3b0-5910643888dd", "total": 1250, "payment_method_name": "Card"}
ON_THE_CARD = {"input.payment_method_name": {"eq": "Card"}}
ASK = {"id": "s1", "kind": "ask", "title": "Is the charge of {{input.total}} fine?"}
NOT_BROUGHT = "“%s” does not come with “a customer card is created”: choose another datum or take it out."


def happened(name: str = CREATED, payload: dict = CARD) -> None:
    OutboxEvent.objects.create(scope_kind=A.kind, scope_key=A.key, name=name, payload=payload)


def automation(trigger_filter: dict | None = None, steps: list | None = None, event: str = CREATED) -> dict:
    return {"name": "Welcome", "trigger": {"kind": "event", "event": event, "filter": trigger_filter or {}}, "steps": steps or []}


def refusals(data: dict, name: str = "flow.flow.create", language: str = "en") -> dict[str, str]:
    """Why saving ``data`` is refused, by field, for a request in ``language``."""
    with translation.override(language), pytest.raises(InvalidPayload) as refused:
        run(name, data, ctx_for(language=language))
    return refused.value.fields


def test_a_condition_on_a_datum_the_event_does_not_bring_is_refused_beside_it():
    happened()
    assert refusals(automation(ON_THE_CARD)) == {"trigger.filter": NOT_BROUGHT % "Payment method name"}


def test_it_is_said_in_the_language_of_whoever_saves_it():
    happened()
    assert refusals(automation(ON_THE_CARD), language="es") == {
        "trigger.filter": "«Nombre de la forma de pago» no llega con «se crea una ficha de cliente»: elige otro dato o quítalo."
    }


def test_a_condition_compared_with_a_datum_the_event_does_not_bring_is_refused_too():
    happened()
    assert refusals(automation({"input.name": {"eq": "input.total"}})) == {"trigger.filter": NOT_BROUGHT % "Total"}


@pytest.mark.parametrize(
    ("step", "field"),
    [
        (ASK, "steps.0.title"),
        ({"id": "s1", "kind": "command", "operation": "task.task.create", "params": {"title": "input.total"}}, "steps.0.params.title"),
        ({"id": "s1", "kind": "condition", "when": {"input.total": {"gt": 100}}}, "steps.0.when"),
        ({"id": "s1", "kind": "ask", "title": "Fine?", "run_if": {"input.total": {"gt": 100}}}, "steps.0.run_if"),
    ],
    ids=["a question", "a datum of an action", "a condition step", "its «Only if…»"],
)
def test_a_step_that_inserts_a_datum_the_event_does_not_bring_is_refused_beside_it(step, field):
    happened()
    assert refusals(automation(steps=[step])) == {field: NOT_BROUGHT % "Total"}


def test_what_the_event_brings_is_saved():
    happened()
    kept = automation({"input.name": {"eq": "Ana"}}, [{**ASK, "title": "Welcome {{input.name}}?"}])
    assert run("flow.flow.create", kept).id


def test_what_comes_inside_a_datum_that_came_empty_is_not_guessed():
    happened()
    assert run("flow.flow.create", automation({"input.address.city": {"eq": "Madrid"}})).id


def test_nothing_is_said_while_the_event_has_not_happened_in_the_business(hub_b):
    with use_hub(hub_b):
        happened()
    assert run("flow.flow.create", automation(ON_THE_CARD, [ASK])).id
    # The positive control: once a card is created in this business, the same is refused.
    happened()
    assert refusals(automation(ON_THE_CARD, [ASK])) == {
        "trigger.filter": NOT_BROUGHT % "Payment method name",
        "steps.0.title": NOT_BROUGHT % "Total",
    }


def test_changing_what_starts_it_checks_the_conditions_and_steps_it_keeps():
    happened(CHARGED, SALE)
    happened()
    flow = make_flow(trigger_kind=Flow.Trigger.EVENT, trigger_event=CHARGED, trigger_filter=ON_THE_CARD, steps=[ASK])
    assert refusals({"id": str(flow.id), "trigger": automation()["trigger"]}, "flow.flow.update") == {
        "steps.0.title": NOT_BROUGHT % "Total",
    }
    moved = {"id": str(flow.id), "trigger": automation(ON_THE_CARD)["trigger"], "steps": [ASK]}
    assert refusals(moved, "flow.flow.update") == {
        "trigger.filter": NOT_BROUGHT % "Payment method name",
        "steps.0.title": NOT_BROUGHT % "Total",
    }


def test_a_rename_never_checks_what_was_saved():
    happened()
    flow = make_flow(trigger_kind=Flow.Trigger.EVENT, trigger_event=CREATED, trigger_filter=ON_THE_CARD)
    assert run("flow.flow.update", {"id": str(flow.id), "name": "Hello"}).name == "Hello"
