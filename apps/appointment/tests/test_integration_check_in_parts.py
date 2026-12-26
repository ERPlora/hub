"""The check of an appointment charged in parts at the till, with the real Sales app (APPOINTMENT-F17, SALE-F22): the
appointment is charged with the last line of its check, and voiding one part leaves only that part to charge again.
"""

import pytest
from live.errors import Conflict
from live.models import OutboxEvent

from apps.appointment import events
from apps.appointment.models.appointments import Appointment, AppointmentService
from apps.sale.models.orders import Order
from apps.tax.models import TaxCategory

from .conftest import (
    HUB_DB,
    employee_linked_to,
    as_ctx,
    make_service,
    run,
)
from .write_checks import actions, book_cut_and_colour

pytestmark = [HUB_DB, pytest.mark.usefixtures("anytime")]

FROM_APPOINTMENT = "sale.sale.created_from_appointment"
CHECK_CLOSED = "sale.order.completed"


@pytest.fixture
def visit(db):
    """An appointment of two services: a cut of 20,00 and a colour of 150,00."""
    return book_cut_and_colour(colour_price=15000)


def deliver(name: str):
    """Hands the newest event ``name`` to Appointments, as the relay does; its reaction's answer."""
    return events.deliver(OutboxEvent.objects.filter(name=name).latest("id"))


def open_check(visit):
    return run("appointment.appointment.charge", {"id": str(visit.id)}).order_id


def names_on(order_id) -> list[str]:
    """The services left to charge on a check."""
    return list(
        Order.objects.get(pk=order_id).lines.live().unpaid().order_by("position", "id").values_list("name", flat=True)
    )


def pay(order_id, *names: str, tell: bool = True):
    """Charges the lines ``names`` of the check (all that is left without them) and tells Appointments."""
    chosen = Order.objects.get(pk=order_id).lines.live().unpaid().filter(name__in=names)
    sale = run(
        "sale.sale.complete",
        {
            "idempotency_key": f"part-{order_id}-{'-'.join(names) or 'rest'}",
            "order_id": str(order_id),
            "line_ids": [str(line.id) for line in chosen],
            "payments": [{"method": "card"}],
        },
    )
    if tell:
        deliver(FROM_APPOINTMENT)
    return sale


def void(sale, *, tell: bool = True):
    run("sale.sale.void", {"sale_id": str(sale.id), "reason": "Wrong card"})
    if tell:
        deliver("sale.sale.voided")


def read(visit):
    return run("appointment.appointment.get", {"id": str(visit.id)})


def test_one_part_leaves_the_appointment_uncharged_and_going_back_to_its_open_check(visit):
    order_id = open_check(visit)
    assert pay(order_id, "Haircut").total == 2000
    after = read(visit)
    assert (after.sale_id, after.order_id, after.status) == (None, order_id, "confirmed")
    assert open_check(visit) == order_id
    assert names_on(order_id) == ["Colour"]
    assert "charged" not in actions(visit.id)


def test_the_last_line_charges_the_appointment_and_completes_it_once(visit):
    order_id = open_check(visit)
    pay(order_id, "Haircut")
    last = pay(order_id)
    after = read(visit)
    assert (after.sale_id, after.status) == (last.id, "completed")
    assert actions(visit.id).count("charged") == actions(visit.id).count("completed") == 1


def test_every_part_told_again_changes_nothing(visit):
    order_id = open_check(visit)
    pay(order_id, "Haircut")
    assert deliver(FROM_APPOINTMENT).changed == 0
    pay(order_id)
    told = [event for event in OutboxEvent.objects.filter(name=FROM_APPOINTMENT).order_by("id")]
    before = read(visit)
    assert [events.deliver(event).changed for event in told] == [0, 0]
    assert read(visit) == before


def test_the_first_part_told_after_the_last_one_changes_nothing(visit):
    order_id = open_check(visit)
    pay(order_id, "Haircut", tell=False)
    pay(order_id, tell=False)
    first, last = OutboxEvent.objects.filter(name=FROM_APPOINTMENT).order_by("id")
    assert events.deliver(last).changed == 1
    assert events.deliver(first).changed == 0
    assert read(visit).status == "completed"


@pytest.mark.parametrize(("voided", "owed", "total"), [("first", "Haircut", 2000), ("last", "Colour", 15000)])
def test_voiding_one_part_leaves_only_that_part_to_charge(visit, voided, owed, total):
    order_id = open_check(visit)
    parts = {"first": pay(order_id, "Haircut"), "last": pay(order_id)}
    void(parts[voided])
    after = read(visit)
    assert (after.sale_id, after.order_id, after.status) == (None, None, "completed")
    assert actions(visit.id)[-1] == "uncharged"

    again = open_check(visit)
    assert (again != order_id, names_on(again)) == (True, [owed])
    sale = pay(again)
    assert sale.total == total
    assert read(visit).sale_id == sale.id
    # The void told again, with that part already charged once more.
    assert deliver("sale.sale.voided").changed == 0
    assert read(visit).sale_id == sale.id


def test_voiding_both_parts_leaves_the_whole_appointment_to_charge(visit):
    order_id = open_check(visit)
    first, last = pay(order_id, "Haircut"), pay(order_id)
    void(first)
    void(last)
    assert names_on(open_check(visit)) == ["Haircut", "Colour"]


def test_a_part_voided_while_the_other_is_unpaid_is_charged_after_the_check(visit):
    order_id = open_check(visit)
    void(pay(order_id, "Haircut"))
    # The check is still the appointment's: what is left on it goes first.
    assert open_check(visit) == order_id
    pay(order_id)
    after = read(visit)
    assert (after.sale_id, after.order_id, after.status) == (None, None, "completed")
    assert deliver(FROM_APPOINTMENT).changed == 0
    again = open_check(visit)
    assert names_on(again) == ["Haircut"]
    assert read(visit).sale_id is None
    assert pay(again).id == read(visit).sale_id


def test_a_check_voided_with_one_part_paid_opens_again_with_what_is_left(visit):
    order_id = open_check(visit)
    pay(order_id, "Haircut")
    run("sale.order.void", {"order_id": str(order_id)})
    deliver("sale.order.voided")
    assert deliver(FROM_APPOINTMENT).changed == 0
    again = open_check(visit)
    assert names_on(again) == ["Colour"]
    sale = pay(again)
    assert read(visit).sale_id == sale.id


def test_a_service_taken_off_the_check_at_the_till_is_not_owed(visit):
    order_id = open_check(visit)
    pay(order_id, "Haircut")
    run("sale.order.add_service_line", {"order_id": str(order_id), "service": "Haircut"})
    colour = Order.objects.get(pk=order_id).lines.get(name="Colour")
    run("sale.order.remove_line", {"order_id": str(order_id), "line_id": str(colour.id)})
    last = pay(order_id)
    assert read(visit).sale_id == last.id


def take_off(order_id, name: str, *, tell: bool = True):
    """Removes the unpaid line ``name`` of the check at the till; the check as the till answers it."""
    line = Order.objects.get(pk=order_id).lines.live().unpaid().get(name=name)
    order = run("sale.order.remove_line", {"order_id": str(order_id), "line_id": str(line.id)})
    if tell and order.status == "completed":
        deliver(CHECK_CLOSED)
    return order


def test_taking_off_all_that_was_left_charges_the_appointment_with_what_was_paid(visit):
    order_id = open_check(visit)
    paid = pay(order_id, "Haircut")
    take_off(order_id, "Colour")
    after = read(visit)
    assert (after.sale_id, after.status) == (paid.id, "completed")
    assert actions(visit.id).count("charged") == actions(visit.id).count("completed") == 1
    with pytest.raises(Conflict) as refused:
        open_check(visit)
    assert refused.value.code == "appointment.already_charged"


def test_a_check_closed_by_taking_off_what_was_left_told_again_or_out_of_order_changes_nothing(visit):
    order_id = open_check(visit)
    paid = pay(order_id, "Haircut", tell=False)
    take_off(order_id, "Colour", tell=False)
    assert deliver(CHECK_CLOSED).changed == 1
    before = read(visit)
    assert before.sale_id == paid.id
    assert [deliver(name).changed for name in (FROM_APPOINTMENT, CHECK_CLOSED)] == [0, 0]
    assert read(visit) == before


def test_voiding_the_paid_part_leaves_it_to_charge_without_what_was_taken_off(visit):
    order_id = open_check(visit)
    paid = pay(order_id, "Haircut")
    take_off(order_id, "Colour")
    void(paid)
    after = read(visit)
    assert (after.sale_id, after.order_id, after.status) == (None, None, "completed")
    again = open_check(visit)
    assert (again != order_id, names_on(again)) == (True, ["Haircut"])
    sale = pay(again)
    assert read(visit).sale_id == sale.id


def test_a_part_voided_before_the_agenda_heard_of_it_is_charged_again(visit):
    order_id = open_check(visit)
    paid = pay(order_id, "Haircut", tell=False)
    take_off(order_id, "Colour", tell=False)
    void(paid, tell=False)
    assert [deliver(name).changed for name in ("sale.sale.voided", CHECK_CLOSED, FROM_APPOINTMENT)] == [0, 0, 0]
    again = open_check(visit)
    assert (again != order_id, names_on(again)) == (True, ["Haircut"])


def test_a_service_put_in_after_voiding_the_charge_is_charged_too(visit):
    order_id = open_check(visit)
    paid = pay(order_id, "Haircut")
    take_off(order_id, "Colour")
    void(paid)
    beard = make_service("Beard", price=1000, duration=15, tax=TaxCategory.objects.get(key="service.generic"))
    AppointmentService.objects.create(
        appointment_id=visit.id, service=beard, name="Beard", price=1000, duration_minutes=15, position=3
    )
    assert names_on(open_check(visit)) == ["Haircut", "Beard"]


def test_an_appointment_changed_to_what_was_taken_off_after_voiding_the_charge_is_charged(visit):
    order_id = open_check(visit)
    paid = pay(order_id, "Haircut")
    take_off(order_id, "Colour")
    void(paid)
    AppointmentService.objects.filter(appointment_id=visit.id, name="Haircut").delete()
    assert names_on(open_check(visit)) == ["Colour"]


def test_taking_off_all_that_was_left_with_the_paid_part_voided_leaves_it_to_charge(visit):
    order_id = open_check(visit)
    void(pay(order_id, "Haircut"))
    take_off(order_id, "Colour")
    after = read(visit)
    assert (after.sale_id, after.order_id, after.status) == (None, order_id, "confirmed")


def test_the_close_of_a_check_of_no_appointment_changes_nothing(visit):
    order = run("sale.order.open", {"service_lines": [{"service_id": str(visit.services[0].service_id)}]})
    pay(order.id, tell=False)
    assert deliver(CHECK_CLOSED).changed == 0
    assert read(visit).status == "confirmed"


def test_voiding_a_sale_with_none_of_its_services_keeps_the_appointment_charged(visit):
    order_id = open_check(visit)
    run("sale.order.add_open_line", {"order_id": str(order_id), "name": "Shampoo", "unit_price": 900, "tax_category_key": "product.generic"})
    paid = pay(order_id, "Haircut", "Colour")
    assert read(visit).sale_id is None  # the shampoo is still on its check
    void(pay(order_id))
    assert read(visit).sale_id == paid.id


def test_what_is_paid_counts_for_an_employee_who_does_not_see_that_sale(visit, make_user):
    from apps.staff.models import Member

    order_id = open_check(visit)
    void(pay(order_id, "Haircut"))
    pay(order_id)
    employee = employee_linked_to(Member.objects.get(pk=visit.staff_id), make_user)
    opened = as_ctx(employee, "appointment.appointment.charge", {"id": str(visit.id)})
    assert names_on(opened.order_id) == ["Haircut"]


def test_a_charge_the_agenda_has_not_heard_of_yet_is_not_opened_again(visit):
    # A check opened at the till and linked to the appointment there, charged: only Sales knows it.
    order = run(
        "sale.order.open",
        {
            "appointment_id": str(visit.id),
            "service_lines": [{"service_id": str(line.service_id), "booked_price": line.price} for line in visit.services],
        },
    )
    pay(order.id, tell=False)
    with pytest.raises(Conflict) as refused:
        open_check(visit)
    assert refused.value.code == "appointment.already_charged"


def test_the_parts_of_an_appointment_are_those_of_its_own_business(visit, hub_b):
    from base.tenancy.context import use_hub

    pay(open_check(visit), "Haircut")
    with use_hub(hub_b):
        assert not Appointment.objects.exists()
        assert not Order.objects.exists()


def test_taking_off_what_was_left_on_a_later_check_charges_the_appointment_with_what_was_paid(visit):
    order_id = open_check(visit)
    paid = pay(order_id, "Haircut")
    run("sale.order.void", {"order_id": str(order_id)})
    deliver("sale.order.voided")
    again = open_check(visit)
    assert (again != order_id, names_on(again)) == (True, ["Colour"])
    take_off(again, "Colour")
    after = read(visit)
    assert (after.sale_id, after.status) == (paid.id, "completed")
