"""``sale.sale.of_appointment``: what the till has charged of an appointment, by its services, as Appointments asks it
(APPOINTMENT-F17)."""

import uuid
from dataclasses import replace

import pytest
from live.errors import PermissionDenied
from live.operations import INTERNAL, get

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
