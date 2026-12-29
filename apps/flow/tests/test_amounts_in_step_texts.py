"""FLOW-F11: an amount inserted in a text an action keeps (the title of a task, a note on a customer) is written as money,
as a question or a WhatsApp writes it: the task said «Difference: -1000» for ten euros missing in the till. A datum of the
action that is no text still gets the figure as it is kept."""

import json

import pytest
from live.models import OutboxEvent
from live.operations import registry

from apps.flow.models import FlowRun
from apps.flow.queries import values
from apps.inventory.models import Product
from apps.task.models import Task

from .conftest import A, HUB_DB, ctx_for, run
from .test_event_amounts import CHARGED, SALE, charged

pytestmark = HUB_DB

CREATE = "task.task.create"


def task(**params) -> dict:
    return {"id": "s1", "kind": "command", "operation": CREATE, "params": params}


@pytest.mark.parametrize(
    ("title", "said"),
    [
        ("Charged {{input.total}} in {{input.sale_number}}", "Charged 120,50\xa0€ in T-0042"),
        ("{{input.total}}", "120,50\xa0€"),
        ("input.total", "120,50\xa0€"),
        ("{{input.items_count}} items", "3 items"),
    ],
    ids=["among words", "alone in a template", "alone", "a number that is no amount"],
)
def test_an_amount_an_event_brings_is_money_in_the_text_of_a_task(title, said):
    done = charged([task(title=title)], grants=(CREATE,))
    assert done.status == FlowRun.Status.SUCCEEDED
    assert Task.objects.get().title == said


def test_an_amount_an_earlier_step_leaves_is_money_in_the_text_of_the_next_action_and_a_figure_in_its_price():
    create = "inventory.product.create"
    first = {"id": "s1", "kind": "command", "operation": create, "params": {"name": "Coffee", "sku": "COF", "price": "input.total", "tax_category_key": "product.generic"}}
    copy = {"name": "Tea", "sku": "TEA", "price": "steps.s1.price", "tax_category_key": "product.generic", "description": "As coffee: {{steps.s1.price}}"}
    second = {"id": "s2", "kind": "command", "operation": create, "params": copy}
    done = charged([first, second], grants=(create,))
    assert done.status == FlowRun.Status.SUCCEEDED, (done.error_code, done.error_message)
    assert list(Product.objects.order_by("sku").values_list("sku", "price", "description")) == [
        ("COF", 12050, ""),
        ("TEA", 12050, "As coffee: 120,50\xa0€"),
    ]


def test_trying_it_says_the_text_the_task_will_have():
    OutboxEvent.objects.create(scope_kind=A.kind, scope_key=A.key, name=CHARGED, payload=SALE)
    document = {"trigger": {"kind": "event", "event": CHARGED}, "steps": [task(title="Total {{input.total}}")]}
    [step] = run("flow.flow.test", {"document": json.dumps(document)}, ctx_for(language="es")).steps
    assert step.params == {"title": "Total 120,50\xa0€"}


def test_only_the_texts_of_a_write_say_an_amount_as_money():
    """A closed list, an id, a day or a number of a write, and what a read looks for, get the figure as it is kept."""

    def says(name: str) -> set[str]:
        return set(values.says_of(registry[name], lambda _path, value: value, [], CHARGED))

    assert {"title", "description"} <= says(CREATE)
    assert says(CREATE).isdisjoint({"priority", "due_at", "assigned_to_id", "project_id", "tags"})
    assert "price" not in says("inventory.product.create")
    assert says("customer.customer.list") == set()
