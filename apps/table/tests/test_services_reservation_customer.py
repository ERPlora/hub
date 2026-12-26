"""A check that sits at a reserved table for the reservation's party takes the reservation's customer when it has none
of its own, however it gets there: brought from the till, moved from another table or seated again after it was
parked, the same as a check Tables opens there (TABLE-F28). One that already has a customer keeps it, and «No
reservation» puts nobody's."""

import uuid

import pytest

from .conftest import HUB_DB, make_customer, make_hold, make_table, make_zone, open_check, run

pytestmark = HUB_DB


@pytest.fixture
def ana():
    return make_customer("Ana García", phone="+34600111222")


@pytest.fixture
def luis():
    return make_customer("Luis Pérez", phone="+34600333444")


@pytest.fixture
def room():
    return make_zone("Dining room")


def reserve(table, customer, *, starts_in: int = 15) -> str:
    """A reservation of ``customer``'s party of three painting ``table`` Reserved; its id."""
    ref = str(uuid.uuid7())
    make_hold(
        table, starts_in=starts_in, ref=ref, party_size=3, label=customer.name, source="reservation", customer_id=customer.id
    )
    return ref


def customer_of(order_id):
    return run("customer.order.customer", {"order_id": str(order_id)}).customer_id


def link(order_id, customer) -> None:
    run("customer.order.link", {"order_id": str(order_id), "customer_id": str(customer.id)})


def elsewhere(room):
    """A party seated at table 2, its check with no customer."""
    return run("table.session.open", {"table_id": str(make_table("2", zone=room).id)})


def brought(table, room, party, own=None):
    check = open_check("Bar")
    if own:
        link(check.id, own)
    return run("table.session.open", {"table_id": str(table.id), "order_id": str(check.id), **party})


def moved(table, room, party, own=None):
    there = elsewhere(room)
    if own:
        link(there.order_id, own)
    return run("table.session.transfer", {"id": str(there.id), "to_table_id": str(table.id), **party})


def parked_then_restored(table, room, party, own=None):
    there = elsewhere(room)
    if own:
        link(there.order_id, own)
    run("table.session.park", {"id": str(there.id)})
    return run("table.session.restore", {"id": str(there.id), "table_id": str(table.id), **party})


def parked_then_brought(table, room, party, own=None):
    there = elsewhere(room)
    if own:
        link(there.order_id, own)
    run("table.session.park", {"id": str(there.id)})
    return run("table.session.open", {"table_id": str(table.id), "order_id": str(there.order_id), **party})


WAYS = pytest.mark.parametrize("sit", [brought, moved, parked_then_restored, parked_then_brought])


@WAYS
def test_a_check_without_a_customer_takes_the_one_of_the_reservation_whose_party_sits(room, ana, sit):
    table = make_table("4", zone=room)
    session = sit(table, room, {"reservation_id": reserve(table, ana)})
    assert customer_of(session.order_id) == ana.id


@WAYS
def test_without_saying_whose_party_it_is_the_check_takes_the_customer_of_the_reservation_at_the_table(room, ana, sit):
    table = make_table("4", zone=room)
    reserve(table, ana)
    session = sit(table, room, {})
    assert customer_of(session.order_id) == ana.id


@WAYS
def test_a_check_with_its_own_customer_keeps_it(room, ana, luis, sit):
    table = make_table("4", zone=room)
    session = sit(table, room, {"reservation_id": reserve(table, ana)}, own=luis)
    assert customer_of(session.order_id) == luis.id


@WAYS
def test_a_party_without_a_reservation_takes_no_customer(room, ana, sit):
    table = make_table("4", zone=room)
    reserve(table, ana)
    session = sit(table, room, {"walk_in": True})
    assert customer_of(session.order_id) is None


@WAYS
def test_of_two_reservations_at_the_table_the_check_takes_the_customer_of_the_one_chosen(room, ana, luis, sit):
    table = make_table("4", zone=room)
    reserve(table, ana, starts_in=-30)
    luis_party = reserve(table, luis, starts_in=10)
    session = sit(table, room, {"reservation_id": luis_party})
    assert customer_of(session.order_id) == luis.id


@WAYS
def test_a_reservation_whose_card_was_deleted_still_seats_the_check_without_a_customer(room, ana, sit):
    table = make_table("4", zone=room)
    party = reserve(table, ana)
    run("customer.customer.delete", {"id": str(ana.id)})
    session = sit(table, room, {"reservation_id": party})
    assert (session.status, customer_of(session.order_id)) == ("open", None)
