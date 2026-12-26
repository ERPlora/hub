"""The check of an appointment split or joined with another at the till and at the tables (APPOINTMENT-F17, SALE-F23,
SALE-F24, TABLE-F16, TABLE-F17): each service is charged for the appointment it was booked in, wherever its line goes."""

import pytest
from live.errors import Conflict
from live.models import OutboxEvent

from apps.appointment import events
from apps.appointment.models.appointments import Appointment
from apps.sale.models.orders import Order
from apps.table.tests.conftest import make_table

from .conftest import HUB_DB, MONDAY, run, wall
from .till_checks import names_on, open_check, pay, read, take_off, void
from .write_checks import actions

pytestmark = [HUB_DB, pytest.mark.usefixtures("anytime")]


def tell(*, backwards: bool = False) -> None:
    """Hands Appointments every event of the till so far, those it already heard included."""
    told = OutboxEvent.objects.filter(name__in=events.REACTIONS).order_by("-id" if backwards else "id")
    for event in told:
        events.deliver(event)


@pytest.fixture
def other(visit):
    """A second appointment, of Marta: the same two services, later that day."""
    from .conftest import make_customer

    make_customer("Marta Ruiz")
    return run(
        "appointment.appointment.create",
        {
            "customer": "Marta Ruiz",
            "services": [{"service": "Haircut"}, {"service": "Colour"}],
            "staff": "Ana",
            "start": wall(MONDAY, "12:00"),
        },
    )


def lines_of(order_id, *names):
    rows = Order.objects.get(pk=order_id).lines.live().unpaid()
    return [str(line.id) for line in rows.filter(name__in=names)]


def split(order_id, *names):
    """Splits the check, moving the lines ``names``; the new check's id."""
    data = {"order_id": str(order_id), "line_ids": lines_of(order_id, *names), "label": "Apart"}
    return run("sale.order.split", data).new_order.id


def join(source, target) -> None:
    run("sale.order.merge", {"from_order_id": str(source), "to_order_id": str(target)})


def walk_in(name: str = "Haircut"):
    """The open check of somebody with no appointment."""
    return run("sale.order.open", {"label": "Walk-in", "service_lines": [{"service": name}]}).id


def open_checks() -> int:
    return Order.objects.filter(status="open").count()


def assert_charged(appointment, sale) -> None:
    after = read(appointment)
    assert (after.sale_id, after.status) == (sale.id, "completed")
    assert actions(appointment.id).count("charged") == 1
    with pytest.raises(Conflict) as refused:
        open_check(appointment)
    assert refused.value.code == "appointment.already_charged"


# --- Splitting ---


def test_what_was_left_after_a_charge_paid_on_a_check_apart_charges_the_appointment(visit):
    order_id = open_check(visit)
    pay(order_id, "Haircut", tell=False)
    apart = split(order_id, "Colour")
    tell()
    assert (read(visit).sale_id, read(visit).order_id) == (None, apart)
    # «Go to the check» leads to what is left, and no empty check stays open behind it.
    assert open_check(visit) == apart
    assert (names_on(apart), open_checks()) == (["Colour"], 1)
    last = pay(apart, tell=False)
    tell()
    assert_charged(visit, last)


@pytest.mark.parametrize("first", ["here", "apart"])
def test_each_half_of_a_split_check_counts_for_the_appointment(visit, first):
    order_id = open_check(visit)
    checks = {"here": order_id, "apart": split(order_id, "Colour")}
    pay(checks.pop(first), tell=False)
    tell()
    [rest] = checks.values()
    assert read(visit).sale_id is None
    assert open_check(visit) == rest
    last = pay(rest, tell=False)
    tell()
    assert_charged(visit, last)


def test_a_check_split_whole_is_charged_on_the_new_one(visit):
    order_id = open_check(visit)
    apart = split(order_id, "Haircut", "Colour")
    assert open_check(visit) == apart
    sale = pay(apart, tell=False)
    tell()
    assert_charged(visit, sale)


def test_a_check_split_whole_and_deleted_leaves_the_whole_appointment_to_charge(visit):
    run("sale.order.void", {"order_id": str(split(open_check(visit), "Haircut", "Colour"))})
    tell()
    assert names_on(open_check(visit)) == ["Haircut", "Colour"]


def test_a_check_split_and_joined_again_is_charged_once(visit):
    order_id = open_check(visit)
    apart = split(order_id, "Colour")
    join(apart, order_id)
    tell()
    assert open_check(visit) == order_id
    assert (sorted(names_on(order_id)), open_checks()) == (["Colour", "Haircut"], 1)
    sale = pay(order_id, tell=False)
    tell()
    assert_charged(visit, sale)


def test_the_original_joined_into_the_new_one_takes_the_appointment_with_it(visit):
    order_id = open_check(visit)
    apart = split(order_id, "Colour")
    join(order_id, apart)
    assert open_check(visit) == apart
    sale = pay(apart, tell=False)
    tell()
    assert_charged(visit, sale)


@pytest.mark.parametrize(("voided", "owed"), [("here", "Haircut"), ("apart", "Colour")])
def test_voiding_one_half_afterwards_leaves_only_it_to_charge(visit, voided, owed):
    order_id = open_check(visit)
    apart = split(order_id, "Colour")
    sales = {"here": pay(order_id, tell=False), "apart": pay(apart, tell=False)}
    tell()
    void(sales[voided], tell=False)
    tell()
    assert (read(visit).sale_id, read(visit).order_id) == (None, None)
    again = open_check(visit)
    assert names_on(again) == [owed]
    pay(again, tell=False)
    tell()
    assert read(visit).sale_id is not None


@pytest.mark.parametrize(("deleted", "owed"), [("here", "Haircut"), ("apart", "Colour")])
def test_deleting_one_half_unpaid_leaves_it_to_charge(visit, deleted, owed):
    order_id = open_check(visit)
    checks = {"here": order_id, "apart": split(order_id, "Colour")}
    run("sale.order.void", {"order_id": str(checks.pop(deleted))})
    tell()
    [rest] = checks.values()
    assert open_check(visit) == rest
    pay(rest, tell=False)
    tell()
    assert (read(visit).sale_id, read(visit).order_id) == (None, None)
    assert names_on(open_check(visit)) == [owed]


def test_taking_off_what_went_to_the_check_apart_charges_the_appointment_with_what_was_paid(visit):
    order_id = open_check(visit)
    apart = split(order_id, "Colour")
    paid = pay(order_id, tell=False)
    assert take_off(apart, "Colour", tell=False).status == "completed"
    tell()
    assert_charged(visit, paid)


# --- Joining ---


def test_an_appointment_follows_its_check_to_the_one_it_is_joined_with(visit):
    order_id, stays = open_check(visit), walk_in()
    join(order_id, stays)
    # Before the agenda hears of it, and after.
    assert open_check(visit) == stays
    tell()
    assert (read(visit).order_id, open_check(visit), open_checks()) == (stays, stays, 1)
    sale = pay(stays, tell=False)
    tell()
    assert_charged(visit, sale)


@pytest.mark.parametrize(("voided", "owed"), [("hers", ["Haircut"]), ("theirs", [])])
def test_a_check_of_no_appointment_joined_into_hers_does_not_pay_for_her(visit, voided, owed):
    order_id = open_check(visit)
    join(walk_in(), order_id)
    assert open_check(visit) == order_id
    own = Order.objects.get(pk=order_id).lines.live().order_by("position").first()
    walk_ins = Order.objects.get(pk=order_id).lines.live().order_by("position").last()
    sales = {
        who: run(
            "sale.sale.complete",
            {
                "idempotency_key": f"joined-{line.id}",
                "order_id": str(order_id),
                "line_ids": [str(line.id)],
                "payments": [{"method": "card"}],
            },
        )
        for who, line in (("hers", own), ("theirs", walk_ins))
    }
    last = pay(order_id, tell=False)
    tell()
    assert_charged(visit, last)
    void(sales[voided], tell=False)
    tell()
    if owed:
        assert read(visit).sale_id is None
        assert names_on(open_check(visit)) == owed
    else:
        assert read(visit).sale_id == last.id


def test_the_checks_of_two_appointments_joined_charge_both(visit, other):
    order_id, stays = open_check(visit), open_check(other)
    join(order_id, stays)
    tell()
    assert (open_check(visit), open_check(other), open_checks()) == (stays, stays, 1)
    sale = pay(stays, tell=False)
    tell()
    for appointment in (visit, other):
        assert_charged(appointment, sale)
    void(sale, tell=False)
    tell()
    for appointment in (visit, other):
        after = read(appointment)
        assert (after.sale_id, after.order_id) == (None, None)
        assert names_on(open_check(appointment)) == ["Haircut", "Colour"]


def test_an_appointment_is_charged_with_its_own_last_service_of_a_joined_check(visit, other):
    order_id, stays = open_check(visit), open_check(other)
    hers = lines_of(order_id, "Haircut", "Colour")
    join(order_id, stays)
    data = {"idempotency_key": "only-hers", "order_id": str(stays), "line_ids": hers, "payments": [{"method": "card"}]}
    sale = run("sale.sale.complete", data)
    tell()
    assert_charged(visit, sale)
    assert (read(other).sale_id, open_check(other)) == (None, stays)
    last = pay(stays, tell=False)
    tell()
    assert_charged(other, last)


def test_two_joined_appointments_split_again_are_each_charged_on_their_own(visit, other):
    order_id, stays = open_check(visit), open_check(other)
    hers = lines_of(order_id, "Haircut", "Colour")
    join(order_id, stays)
    apart = run("sale.order.split", {"order_id": str(stays), "line_ids": hers, "label": "Apart"}).new_order.id
    tell()
    assert (open_check(visit), open_check(other)) == (apart, stays)
    sale = pay(apart, tell=False)
    tell()
    assert_charged(visit, sale)
    assert read(other).sale_id is None


def test_deleting_the_joined_check_leaves_both_appointments_to_charge(visit, other):
    order_id, stays = open_check(visit), open_check(other)
    join(order_id, stays)
    run("sale.order.void", {"order_id": str(stays)})
    tell()
    for appointment in (visit, other):
        assert read(appointment).order_id is None
        assert names_on(open_check(appointment)) == ["Haircut", "Colour"]


# --- The notices, repeated or out of order ---


@pytest.mark.parametrize("backwards", [False, True])
def test_everything_told_at_the_end_and_again_charges_once(visit, other, backwards):
    order_id, stays = open_check(visit), open_check(other)
    pay(order_id, "Haircut", tell=False)
    apart = split(order_id, "Colour")
    join(apart, stays)
    sale = pay(stays, tell=False)
    tell(backwards=backwards)
    before = [read(visit), read(other)]
    assert [appointment.sale_id for appointment in before] == [sale.id, sale.id]
    tell(backwards=not backwards)
    assert [read(visit), read(other)] == before
    for appointment in (visit, other):
        assert actions(appointment.id).count("charged") == actions(appointment.id).count("completed") == 1


def test_a_cancelled_appointment_does_not_keep_the_other_of_its_check_uncharged(visit, other):
    order_id, stays = open_check(visit), open_check(other)
    pay(stays, "Haircut", tell=False)
    join(order_id, stays)
    for line in lines_of(stays, "Haircut", "Colour"):
        run("sale.order.remove_line", {"order_id": str(stays), "line_id": line})
    Appointment.objects.filter(pk=visit.id).update(status="cancelled")
    events.deliver(OutboxEvent.objects.get(name="sale.order.completed"))
    assert read(other).status == "completed"


# --- A part voided, and then taken off ---


def test_a_voided_part_taken_off_its_new_check_is_not_asked_for_again(visit):
    order_id = open_check(visit)
    kept = pay(order_id, "Haircut", tell=False)
    voided = pay(order_id, tell=False)
    void(voided, tell=False)
    tell()
    again = open_check(visit)
    take_off(again, "Colour", tell=False)
    tell()
    after = read(visit)
    assert (after.sale_id, after.status) == (kept.id, "completed")
    with pytest.raises(Conflict) as refused:
        open_check(visit)
    assert refused.value.code == "appointment.already_charged"


# --- At the tables ---


def seat(number: str, order_id=None):
    table = make_table(number)
    brought = {"order_id": str(order_id)} if order_id else {}
    return table, run("table.session.open", {"table_id": str(table.id), **brought})


def test_a_table_with_an_appointments_check_joined_with_another_charges_the_appointment(visit):
    _, session = seat("1", open_check(visit))
    joined_with, stays = seat("2")
    run("sale.order.add_service_line", {"order_id": str(stays.order_id), "service": "Haircut"})
    run("table.session.merge", {"id": str(session.id), "into_table_id": str(joined_with.id)})
    tell()
    assert open_check(visit) == stays.order_id
    sale = pay(stays.order_id, tell=False)
    tell()
    assert_charged(visit, sale)


def test_a_table_with_an_appointments_check_split_after_a_part_charges_the_appointment(visit):
    order_id = open_check(visit)
    _, session = seat("1", order_id)
    pay(order_id, "Haircut", tell=False)
    data = {"id": str(session.id), "line_ids": lines_of(order_id, "Colour")}
    apart = run("table.session.split", data).new_session.order_id
    sale = pay(apart, tell=False)
    tell()
    assert_charged(visit, sale)
