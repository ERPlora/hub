"""A reservation or a waitlist entry sent twice by the same attempt (RESERVATION-F06, F14): the answer of the first was
lost on its way, and the window sends it again with its key. The retry gets what the first made: the day counts its
guests once, the table is not refused as taken by its own booking and the guest is on the waitlist once."""

import pytest
from live.errors import Conflict, NotFound

from apps.customer.models import Customer
from apps.reservation.models import Reservation, WaitlistEntry
from base.tests.sent_twice import sent_twice

from .conftest import HUB_DB, THURSDAY, TOMORROW, book, events, make_slot, make_table, open_week, run

pytestmark = HUB_DB
KEY = "attempt-0190c5a0-0021"


def add_to_waitlist(**more):
    return run(
        "reservation.waitlist.create",
        {"guest_name": "Luis Pérez", "guest_phone": "600333444", "date": TOMORROW.isoformat(), "preferred_time": "21:00",
         "party_size": 3, **more},
    )


def test_a_reservation_made_again_by_the_same_attempt_is_made_once():
    open_week()
    first, again = sent_twice("reservation.reservation.create", book, KEY)
    assert (again.id, again.guest_name, again.party_size) == (first.id, "Ana García", 4)
    assert (Reservation.objects.count(), Customer.objects.count()) == (1, 1)
    assert events() == ["reservation.reservation.created"]


def test_a_reservation_at_a_table_made_again_is_not_refused_as_taken_by_itself():
    open_week()
    table = make_table("5")
    first = book(table_id=str(table.id), attempt_key=KEY)
    assert book(table_id=str(table.id), attempt_key=KEY).id == first.id
    assert Reservation.objects.filter(table=table).count() == 1


def test_a_reservation_that_took_the_last_place_made_again_is_the_same_one():
    make_slot(THURSDAY, "20:00", "23:30", max_reservations=1)
    first = book(attempt_key=KEY)
    assert book(attempt_key=KEY).id == first.id
    assert Reservation.objects.count() == 1


def test_a_reservation_made_again_is_the_one_made_even_if_it_was_confirmed_since():
    open_week()
    first = book(attempt_key=KEY)
    run("reservation.reservation.confirm", {"id": str(first.id)})
    again = book(attempt_key=KEY)
    assert (again.id, again.status) == (first.id, "confirmed")


def test_a_reservation_without_a_key_or_with_another_is_another_reservation():
    open_week()
    book(attempt_key=KEY)
    book(attempt_key=f"{KEY}-other")
    book()
    assert Reservation.objects.count() == 3


def test_a_reservation_deleted_since_is_not_made_a_second_time():
    open_week()
    first = book(attempt_key=KEY)
    run("reservation.reservation.delete", {"id": str(first.id)})
    with pytest.raises(NotFound) as gone:
        book(attempt_key=KEY)
    assert gone.value.code == "reservation.reservation_not_found"
    assert Reservation.objects.count() == 1


def test_the_key_of_a_reservation_with_other_content_is_refused_naming_the_reservation_made():
    open_week()
    book(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        book(party_size=6, attempt_key=KEY)
    assert refused.value.code == "reservation.attempt_key_reused"
    assert refused.value.message == (
        "The reservation for Ana García was already made, as it was before your latest changes. Find it in "
        "Reservations: booking again makes another one."
    )
    assert Reservation.objects.count() == 1


def test_an_entry_added_again_by_the_same_attempt_is_added_once():
    first, again = sent_twice("reservation.waitlist.create", add_to_waitlist, KEY)
    assert (again.id, again.guest_name, again.party_size) == (first.id, "Luis Pérez", 3)
    assert (WaitlistEntry.objects.count(), Customer.objects.count()) == (1, 1)
    assert events() == ["reservation.waitlist.created"]


def test_an_entry_without_a_key_or_with_another_is_another_entry():
    add_to_waitlist(attempt_key=KEY)
    add_to_waitlist(attempt_key=f"{KEY}-other")
    add_to_waitlist()
    assert WaitlistEntry.objects.count() == 3


def test_an_entry_removed_since_is_not_added_a_second_time():
    first = add_to_waitlist(attempt_key=KEY)
    run("reservation.waitlist.delete", {"id": str(first.id)})
    with pytest.raises(NotFound) as gone:
        add_to_waitlist(attempt_key=KEY)
    assert gone.value.code == "reservation.entry_not_found"
    assert WaitlistEntry.objects.count() == 1


def test_the_key_of_an_entry_with_other_content_is_refused_naming_the_entry_made():
    add_to_waitlist(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        add_to_waitlist(party_size=5, attempt_key=KEY)
    assert refused.value.code == "reservation.attempt_key_reused"
    assert refused.value.message == (
        "Luis Pérez was already added to the waitlist, as they were before your latest changes. Find them in the "
        "Waitlist: adding them again puts them on it twice."
    )
    assert WaitlistEntry.objects.count() == 1
