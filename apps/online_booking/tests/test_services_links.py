"""Moving a booking from its personal link: the customer moves it to a free time within the same window as cancelling,
and the diary judges the new time as it judges any move."""

import datetime as dt

import pytest
from live.errors import Conflict

from apps.appointment.models.appointments import Appointment
from apps.online_booking.models import Booking
from apps.online_booking.queries.visitors import hash_token

from .conftest import HUB_DB, TUESDAY, at, make_appointment, make_customer, make_rules, public, wall

pytestmark = HUB_DB

TOKEN = "r" * 43
WEDNESDAY = TUESDAY + dt.timedelta(days=1)


def linked(salon, day: dt.date, hhmm: str, **fields) -> Appointment:
    appointment = make_appointment(salon.lucia, salon.ana, [salon.cut], at(day, hhmm), **fields)
    Booking.objects.create(appointment=appointment, token_hash=hash_token(TOKEN))
    return appointment


def test_the_customer_moves_her_booking_to_a_free_time_and_keeps_its_number(salon):
    make_rules(cancellation_notice_hours=24)
    appointment = linked(salon, WEDNESDAY, "10:00")

    moved = public("reschedule", {"token": TOKEN, "start": wall(WEDNESDAY, "11:00")})

    appointment.refresh_from_db()
    assert moved.number == appointment.number
    assert (appointment.start, appointment.status) == (at(WEDNESDAY, "11:00"), "confirmed")
    assert moved.start == at(WEDNESDAY, "11:00")


def test_past_the_cancelling_window_the_link_cannot_move_the_booking(salon):
    make_rules(cancellation_notice_hours=24)
    appointment = linked(salon, TUESDAY, "07:00")

    with pytest.raises(Conflict) as refused:
        public("reschedule", {"token": TOKEN, "start": wall(TUESDAY, "11:00")})

    appointment.refresh_from_db()
    assert refused.value.code == "online_booking.cannot_reschedule"
    assert appointment.start == at(TUESDAY, "07:00")


def test_without_customer_cancellation_the_link_cannot_move_the_booking(salon):
    make_rules(allow_customer_cancellation=False)
    appointment = linked(salon, WEDNESDAY, "10:00")

    with pytest.raises(Conflict) as refused:
        public("reschedule", {"token": TOKEN, "start": wall(WEDNESDAY, "11:00")})

    appointment.refresh_from_db()
    assert refused.value.code == "online_booking.cannot_reschedule"
    assert appointment.start == at(WEDNESDAY, "10:00")


def test_a_cancelled_booking_cannot_be_moved_from_its_link(salon):
    make_rules(cancellation_notice_hours=24)
    appointment = linked(salon, WEDNESDAY, "10:00", status="cancelled")

    with pytest.raises(Conflict) as refused:
        public("reschedule", {"token": TOKEN, "start": wall(WEDNESDAY, "11:00")})

    appointment.refresh_from_db()
    assert refused.value.code == "online_booking.cannot_reschedule"
    assert appointment.start == at(WEDNESDAY, "10:00")


def test_a_new_time_the_diary_does_not_have_free_is_refused_and_nothing_moves(salon):
    make_rules(cancellation_notice_hours=24)
    appointment = linked(salon, WEDNESDAY, "10:00")
    make_appointment(make_customer("Marta Gil"), salon.ana, [salon.cut], at(WEDNESDAY, "11:00"))

    with pytest.raises(Conflict):
        public("reschedule", {"token": TOKEN, "start": wall(WEDNESDAY, "11:00")})

    appointment.refresh_from_db()
    assert appointment.start == at(WEDNESDAY, "10:00")
