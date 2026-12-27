"""A booking sent twice by the same attempt (ONLINE_BOOKING-F01): the answer of the first was lost on its way, on a
phone whose coverage comes and goes, and «Book» sends it again with its key. One appointment; the retry gets it, with a
link that opens it."""

import pytest
from live.errors import Conflict, NotFound

from apps.appointment.models.appointments import Appointment
from apps.online_booking.models import Booking
from apps.online_booking.services.public_booking import VISITOR_PER_HOUR
from base.tests.sent_twice import sent_twice

from .conftest import HUB_DB, booking_data, ctx_for, events, public, run

pytestmark = HUB_DB
KEY = "booking-0190c5a0-0001"


def test_a_booking_with_no_preference_sent_again_is_one_appointment_with_a_working_link(salon):
    first, again = sent_twice("online_booking.public.book", lambda **key: public("book", booking_data(salon, "12:00", **key)), KEY)
    assert (again.number, again.staff_name, again.start, again.status) == (
        first.number, first.staff_name, first.start, first.status,
    )
    assert (Appointment.objects.count(), Booking.objects.count()) == (1, 1)
    assert len(events("online_booking.booking.created")) == 1
    assert public("booking", {"token": again.token}).number == first.number
    # The lost answer's link never reached her: only the one she was given opens the booking.
    with pytest.raises(NotFound):
        public("booking", {"token": first.token})


def test_a_booking_with_her_professional_sent_again_is_hers_and_not_a_taken_time(salon):
    first = public("book", booking_data(salon, "12:00", staff_id=str(salon.ana.id), attempt_key=KEY))
    again = public("book", booking_data(salon, "12:00", staff_id=str(salon.ana.id), attempt_key=KEY))
    assert (again.number, again.staff_name) == (first.number, "Ana López")
    assert Appointment.objects.count() == 1


def test_bookings_without_a_key_or_with_another_are_other_appointments(salon):
    public("book", booking_data(salon, "12:00", attempt_key=KEY))
    public("book", booking_data(salon, "12:00", attempt_key=f"{KEY}-other"))
    assert Appointment.objects.count() == 2


def test_the_booking_sent_again_is_answered_even_when_her_device_reached_its_limit_since(salon):
    for hour in range(10, 10 + VISITOR_PER_HOUR - 1):
        public("book", booking_data(salon, f"{hour}:00", phone=f"69900011{hour - 10}"))
    last = public("book", booking_data(salon, "16:00", phone="612 999 000", attempt_key=KEY))
    assert public("book", booking_data(salon, "16:00", phone="612 999 000", attempt_key=KEY)).number == last.number


def test_its_key_with_other_content_is_refused_naming_the_booking_made(salon):
    first = public("book", booking_data(salon, "12:00", attempt_key=KEY))
    with pytest.raises(Conflict) as refused:
        public("book", booking_data(salon, "13:00", attempt_key=KEY))
    assert refused.value.code == "online_booking.attempt_key_reused"
    assert refused.value.message == (
        f"Your booking {first.number} was already made, as it was before your latest changes. Booking again makes "
        "another one; to change that one, call the business."
    )
    assert Appointment.objects.count() == 1


def test_erasing_the_customer_leaves_nothing_of_what_the_attempt_sent(salon):
    booked = public("book", booking_data(salon, "12:00", attempt_key=KEY))
    card = Appointment.objects.get(number=booked.number).customer
    erased = run("online_booking.customer.erase", {"id": str(card.id)}, ctx=ctx_for(permissions={"*"}))
    assert erased.changed == 1
    booking = Booking.objects.get()
    assert (booking.attempt_key, booking.attempt_digest) == (None, "")
