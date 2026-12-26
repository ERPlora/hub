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
    return answer.open_order_id, answer.is_settled, answer.sale_id, answer.charged, answer.voided


def test_an_appointment_the_till_never_charged_has_nothing(services):
    assert asked() == (None, False, None, [], [])


def test_a_check_charged_in_parts_is_settled_with_its_last_line(services):
    cut, colour = services
    order = check_of(VISIT, services)
    assert asked() == (order.id, False, None, [], [])
    first = pay(order, order.lines[0])
    assert asked() == (order.id, False, first.id, [cut], [])
    last = pay(order)
    open_order_id, is_settled, sale_id, charged, voided = asked()
    assert (open_order_id, is_settled, sale_id, sorted(charged), voided) == (None, True, last.id, sorted([cut, colour]), [])


def test_a_voided_part_is_no_longer_charged(services):
    cut, colour = services
    order = check_of(VISIT, services)
    first, last = pay(order, order.lines[0]), pay(order)
    void(last)
    assert asked() == (None, True, first.id, [cut], [colour])
    void(first)
    open_order_id, is_settled, sale_id, charged, voided = asked()
    assert (open_order_id, is_settled, sale_id, charged, sorted(voided)) == (None, False, None, [], sorted([cut, colour]))


def test_the_sales_of_another_appointment_do_not_count(services):
    pay(check_of(uuid.uuid7(), services))
    assert asked() == (None, False, None, [], [])


def test_whoever_opens_the_check_may_ask_it_and_the_assistant_does_not(services):
    assert (get(ASKED).kind, get(ASKED).ai, get(ASKED).expose_api) == ("query", INTERNAL, False)
    assert asked(ctx=ctx_for("hub_employee")) == (None, False, None, [], [])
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
    assert asked()[:3] == (None, True, paid.id)
    closed = OutboxEvent.objects.get(name="sale.order.completed")
    assert closed.payload == {"order_id": str(order.id), "appointment_id": str(VISIT), "appointment_ids": [str(VISIT)]}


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


# --- Split and joined checks: each line keeps its appointment ---


def split(order, *lines):
    data = {"order_id": str(order.id), "line_ids": [str(line.id) for line in lines], "label": "Apart"}
    answer = run("sale.order.split", data)
    return answer.order, answer.new_order


def test_a_split_leaves_no_empty_check_of_an_appointment_with_a_part_charged(services):
    order = check_of(VISIT, services)
    pay(order, order.lines[0])
    here, apart = split(order, order.lines[1])
    assert (here.status, apart.status) == ("completed", "open")
    assert asked()[:2] == (apart.id, False)
    sale = pay(apart)
    assert sale.appointment_id == VISIT
    assert asked()[:3] == (None, True, sale.id)


def test_a_split_that_leaves_something_keeps_both_checks_open(services):
    order = check_of(VISIT, services)
    here, apart = split(order, order.lines[1])
    assert (here.status, here.appointment_id, apart.status) == ("open", VISIT, "open")
    assert asked()[0] == order.id


def test_a_check_of_no_appointment_splits_and_joins_as_ever(services):
    order = run("sale.order.open", {"service_lines": [{"service_id": str(service)} for service in services]})
    pay(order, order.lines[0])
    here, apart = split(order, order.lines[1])
    assert (here.status, apart.status) == ("open", "open")
    run("sale.order.merge", {"from_order_id": str(apart.id), "to_order_id": str(here.id)})
    assert pay(here).appointment_id is None
    assert not OutboxEvent.objects.filter(name="sale.sale.created_from_appointment").exists()
    assert OutboxEvent.objects.get(name="sale.order.completed").payload["appointment_ids"] == []


def test_opening_the_check_of_an_appointment_answers_the_one_its_lines_went_to(services):
    order, stays = check_of(VISIT, services), check_of(uuid.uuid7(), services)
    run("sale.order.merge", {"from_order_id": str(order.id), "to_order_id": str(stays.id)})
    again = check_of(VISIT, services)
    assert (again.id, again.already, again.lines_count) == (stays.id, True, 4)


def test_a_sale_of_two_joined_appointments_names_both_when_charged_and_when_voided(services):
    other = uuid.uuid7()
    order, stays = check_of(VISIT, services), check_of(other, services)
    run("sale.order.merge", {"from_order_id": str(order.id), "to_order_id": str(stays.id)})
    sale = pay(stays)
    told = OutboxEvent.objects.filter(name="sale.sale.created_from_appointment").order_by("id")
    assert {event.payload["appointment_id"] for event in told} == {str(VISIT), str(other)}
    void(sale)
    voided = OutboxEvent.objects.get(name="sale.sale.voided").payload
    assert set(voided["appointment_ids"]) == {str(VISIT), str(other)}
    assert voided["appointment_id"] == str(sale.appointment_id)


def test_what_is_added_to_a_joined_check_is_of_no_appointment(services):
    order = check_of(VISIT, services)
    walk_in = run("sale.order.open", {"service_lines": [{"service_id": str(services[0])}]})
    run("sale.order.merge", {"from_order_id": str(walk_in.id), "to_order_id": str(order.id)})
    run("sale.order.add_service_line", {"order_id": str(order.id), "service_id": str(services[0])})
    pay(run("sale.order.get", {"order_id": str(order.id)}), *order.lines)
    assert asked()[:2] == (None, True)
    assert Order.objects.get(pk=order.id).status == "open"


def test_linking_a_check_to_another_appointment_keeps_what_it_charged_for_the_first(services):
    cut, _colour = services
    order = check_of(VISIT, services)
    paid = pay(order, order.lines[0])
    run("sale.order.set_appointment", {"order_id": str(order.id), "appointment_id": None})
    assert asked() == (None, True, paid.id, [cut], [])


def test_a_voided_part_taken_off_its_new_check_is_told_as_taken_off(services):
    cut, colour = services
    order = check_of(VISIT, services)
    kept = pay(order, order.lines[0])
    void(pay(order))
    assert asked() == (None, True, kept.id, [cut], [colour])
    again = check_of(VISIT, [colour])
    take_off(again, again.lines[0])
    assert asked() == (None, True, kept.id, [cut], [])
    assert run(ASKED, {"appointment_id": str(VISIT)}).taken_off == [colour]
