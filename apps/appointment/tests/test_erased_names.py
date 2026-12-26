"""An erased customer's name stays nowhere in the business's database (APPOINTMENT-F24, CUSTOMER-F16): not in the
notices her appointments left in the outbox, those of a series and those of a card merged into hers included, nor in
the automations they started. Through the real apps and the worker's real relay.
"""

import pytest
from live.models import OutboxEvent

from apps.flow.models import FlowRun
from base.tests.whole_database import tables_keeping

from .conftest import HUB_DB_COMMITTED, MONDAY, make_member, make_service, run, wall

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("anytime", "factory_data")]

SURNAME = "Íñigo"
CREATED = "appointment.appointment.created"


def book(customer_id, start: str):
    services = [{"service": "Haircut"}]
    return run(
        "appointment.appointment.create",
        {"customer_id": str(customer_id), "services": services, "staff": "Ana", "start": wall(MONDAY, start)},
    )


def book_series(customer_id, times: int):
    data = {"services": [{"service": "Haircut"}], "staff": "Ana", "frequency": "weekly", "time": "16:00"}
    return run(
        "appointment.recurring.create",
        {**data, "customer_id": str(customer_id), "start_date": MONDAY, "max_occurrences": times},
    )


def names_announced() -> list[str]:
    return [event.payload["customer_name"] for event in OutboxEvent.objects.filter(name=CREATED).order_by("created_at", "id")]


def a_task_for_each_appointment() -> None:
    """«When an appointment is booked → create a task», as the owner makes it."""
    step = {"id": "s1", "kind": "command", "operation": "task.task.create", "params": {"title": "Prepare {{input.number}}"}}
    made = run("flow.flow.create", {"name": "Prepare", "trigger": {"kind": "event", "event": CREATED}, "steps": [step]})
    run("flow.flow.grant", {"id": str(made.id), "operations": ["task.task.create"]})
    run("flow.flow.set_enabled", {"id": str(made.id), "enabled": True})


@pytest.fixture
def cast(db):
    make_service("Haircut", duration=30)
    make_member("Ana", "López")


def test_an_erased_customer_is_named_nowhere_in_the_business(cast, worker_loop):
    a_task_for_each_appointment()
    kept = run("customer.customer.create", {"name": f"Remedios {SURNAME}", "phone": "600111222"})
    twin = run("customer.customer.create", {"name": f"Reme {SURNAME}", "phone": "600999888"})
    book(kept.id, "10:00")
    book(twin.id, "11:00")
    book_series(kept.id, 2)
    run("customer.customer.merge", {"id": str(kept.id), "absorbed_id": str(twin.id)})
    worker_loop()
    assert {"live_outboxevent", "flow_flowrun", "appointment_appointment"} <= tables_keeping(SURNAME)
    assert FlowRun.objects.filter(status="succeeded").count() == 4

    run("customer.customer.erase", {"id": str(kept.id)})
    worker_loop()

    assert tables_keeping(SURNAME) == set()
    assert names_announced() == [""] * 4


def test_the_other_customers_notices_keep_their_name(cast, worker_loop):
    erased = run("customer.customer.create", {"name": f"Remedios {SURNAME}", "phone": "600111222"})
    other = run("customer.customer.create", {"name": "Lucía Pérez", "phone": "600999888"})
    book(erased.id, "10:00")
    book(other.id, "11:00")

    run("customer.customer.erase", {"id": str(erased.id)})
    worker_loop()

    assert names_announced() == ["", "Lucía Pérez"]
