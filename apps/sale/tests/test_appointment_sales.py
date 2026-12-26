"""``sale.sale.of_appointment``: what the till has charged of an appointment, by its services, as Appointments asks it
(APPOINTMENT-F17)."""

import uuid
from dataclasses import replace

import pytest
from django.utils import timezone
from live.errors import PermissionDenied
from live.models import OutboxEvent
from live.operations import INTERNAL, get

from apps.sale.models.orders import Order, OrderLine
from apps.sale.tests.conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB

ASKED = "sale.sale.of_appointment"
VISIT = uuid.UUID("01980000-0000-7000-8000-000000000001")


@pytest.fixture
def services(db):
    return [
        run("service.service.create", {"name": name, "price": price, "tax_category_key": "service.generic"}).id
        for name, price in (("Haircut", 2000), ("Colour", 15000))
    ]


def check_of(appointment, services):
    return run(
        "sale.order.open",
        {"appointment_id": str(appointment), "service_lines": [{"service_id": str(service)} for service in services]},
    )


def pay(order, *lines):
    return run(
        "sale.sale.complete",
        {
            "idempotency_key": f"of-appointment-{order.id}-{len(lines)}",
            "order_id": str(order.id),
            "line_ids": [str(line.id) for line in lines],
            "payments": [{"method": "card"}],
        },
    )


def void(sale):
    run("sale.sale.void", {"sale_id": str(sale.id), "reason": "Wrong card"})


def asked(appointment=VISIT, ctx=None):
    answer = run(ASKED, {"appointment_id": str(appointment)}, ctx)
    return answer.is_open, answer.is_settled, answer.sale_id, answer.charged, answer.voided


def test_an_appointment_the_till_never_charged_has_nothing(services):
    assert asked() == (False, False, None, [], [])


def test_a_check_charged_in_parts_is_settled_with_its_last_line(services):
    cut, colour = services
    order = check_of(VISIT, services)
    assert asked() == (True, False, None, [], [])
    first = pay(order, order.lines[0])
    assert asked() == (True, False, first.id, [cut], [])
    last = pay(order)
    is_open, is_settled, sale_id, charged, voided = asked()
    assert (is_open, is_settled, sale_id, sorted(charged), voided) == (False, True, last.id, sorted([cut, colour]), [])


def test_a_voided_part_is_no_longer_charged(services):
    cut, colour = services
    order = check_of(VISIT, services)
    first, last = pay(order, order.lines[0]), pay(order)
    void(last)
    assert asked() == (False, True, first.id, [cut], [colour])
    void(first)
    is_open, is_settled, sale_id, charged, voided = asked()
    assert (is_open, is_settled, sale_id, charged, sorted(voided)) == (False, False, None, [], sorted([cut, colour]))


def test_the_sales_of_another_appointment_do_not_count(services):
    pay(check_of(uuid.uuid7(), services))
    assert asked() == (False, False, None, [], [])


def test_whoever_opens_the_check_may_ask_it_and_the_assistant_does_not(services):
    assert (get(ASKED).kind, get(ASKED).ai, get(ASKED).expose_api) == ("query", INTERNAL, False)
    assert asked(ctx=ctx_for("hub_employee")) == (False, False, None, [], [])
    with pytest.raises(PermissionDenied):
        asked(ctx=replace(ctx_for(), permissions=frozenset({"sale.view_sale"})))


def take_off(order, line):
    return run("sale.order.remove_line", {"order_id": str(order.id), "line_id": str(line.id)})


def test_an_appointments_check_closes_when_what_was_left_of_it_is_taken_off(services):
    order = check_of(VISIT, services)
    paid = pay(order, order.lines[0])
    after = take_off(order, order.lines[1])
    assert (after.status, after.provisional_total) == ("completed", 0)
    assert Order.objects.get(pk=order.id).closed_at is not None
    assert asked()[:3] == (False, True, paid.id)
    closed = OutboxEvent.objects.get(name="sale.order.completed")
    assert closed.payload == {"order_id": str(order.id), "appointment_id": str(VISIT)}


def test_voiding_the_last_line_the_kitchen_had_closes_it_too(services):
    order = check_of(VISIT, services)
    pay(order, order.lines[0])
    OrderLine.objects.filter(pk=order.lines[1].id).update(fired_at=timezone.now())
    after = run("sale.order.void_line", {"order_id": str(order.id), "line_id": str(order.lines[1].id), "reason": "Left"})
    assert after.status == "completed"


def test_a_check_stays_open_while_there_is_something_on_it_or_nothing_was_charged(services):
    order = check_of(VISIT, services)
    assert take_off(order, order.lines[0]).status == "open"
    assert take_off(order, order.lines[1]).status == "open"
    voided = check_of(uuid.uuid7(), services)
    void(pay(voided, voided.lines[0]))
    assert take_off(voided, voided.lines[1]).status == "open"


def test_a_check_of_no_appointment_stays_open_with_nothing_left_on_it(services):
    order = run("sale.order.open", {"service_lines": [{"service_id": str(service)} for service in services]})
    pay(order, order.lines[0])
    assert take_off(order, order.lines[1]).status == "open"
    assert not OutboxEvent.objects.filter(name="sale.order.completed").exists()


def test_what_was_taken_off_a_charged_check_is_told_apart(services):
    cut, colour = services
    order = check_of(VISIT, services)
    pay(order, order.lines[0])
    take_off(order, order.lines[1])
    assert run(ASKED, {"appointment_id": str(VISIT)}).taken_off == [colour]


def test_what_was_taken_off_a_check_that_was_not_charged_does_not_count(services):
    order = check_of(VISIT, services)
    take_off(order, order.lines[1])
    assert run(ASKED, {"appointment_id": str(VISIT)}).taken_off == []
    run("sale.order.void", {"order_id": str(order.id)})
    assert run(ASKED, {"appointment_id": str(VISIT)}).taken_off == []


def test_a_later_check_of_an_appointment_with_a_part_charged_closes_when_emptied_too(services):
    cut, colour = services
    first = check_of(VISIT, services)
    pay(first, first.lines[0])
    run("sale.order.void", {"order_id": str(first.id)})
    again = check_of(VISIT, [colour])
    assert take_off(again, again.lines[0]).status == "completed"
    assert run(ASKED, {"appointment_id": str(VISIT)}).taken_off == [colour]
