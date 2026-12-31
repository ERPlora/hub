"""What the Hub refuses of a booking is known before the assistant's card (RESERVATION-F06, F08, F16): the check of each
write that books refuses with the very reason the write would, and writes nothing."""

import inspect

import pytest
from live.errors import OperationError
from live.operations import registry

from apps.reservation.models import Reservation, WaitlistEntry
from apps.reservation.tests.conftest import (
    HUB_DB,
    TOMORROW,
    make_blocked,
    make_customer,
    make_entry,
    make_reservation,
    make_slot,
    make_table,
    open_week,
    run,
    set_rules,
    set_week_hours,
)
from base.assistant.cards import check_of

pytestmark = HUB_DB

BOOK, CHANGE, CONVERT = "reservation.reservation.create", "reservation.reservation.update", "reservation.waitlist.convert"
ANA = {"guest_name": "Ana", "guest_phone": "600111222", "date": TOMORROW.isoformat(), "time": "21:00", "party_size": 2}


def closed_at_dinner():
    open_week()
    set_week_hours([("13:00", "16:00")])


def with_no_slots():
    """A restaurant that never made one."""


def on_a_blocked_day():
    open_week()
    make_blocked()


def with_its_slot_full():
    make_slot(TOMORROW.weekday(), "20:00", "23:30", 1)
    make_reservation(guest_name="Luis")


def with_table_5_taken():
    open_week()
    make_reservation(guest_name="Luis", table=make_table("5"), status="confirmed")


WHEN_REFUSED = [
    (closed_at_dinner, "reservation.outside_schedule"),
    (with_no_slots, "reservation.no_service_day"),
    (on_a_blocked_day, "reservation.date_blocked"),
    (with_its_slot_full, "reservation.no_capacity"),
]


def code_of(name: str, data: dict) -> str | None:
    try:
        run(name, data)
    except OperationError as refused:
        return refused.code
    return None


def checked(write: str, data: dict) -> str | None:
    """The first reason the checks of ``write`` refuse ``data`` with, each given the data it takes."""
    names = check_of(registry[write])
    codes = (
        code_of(name, {key: value for key, value in data.items() if key in registry[name].input.model_fields})
        for name in ((names,) if isinstance(names, str) else names)
    )
    return next((code for code in codes if code), None)


def book_at_lunch() -> dict:
    return {"id": str(make_reservation(time="14:00").pk), "time": "21:00"}


ASKED = {
    BOOK: lambda: ANA,
    CHANGE: book_at_lunch,
    CONVERT: lambda: {"id": str(make_entry().pk)},
}


@pytest.mark.parametrize("write", ASKED)
@pytest.mark.parametrize(("book", "code"), WHEN_REFUSED, ids=lambda value: getattr(value, "__name__", value))
def test_a_time_the_book_refuses_is_refused_before_the_card_with_the_reason_of_the_write(write, book, code):
    book()
    data = ASKED[write]()
    rows = Reservation.objects.count()
    assert (checked(write, data), code_of(write, data)) == (code, code)
    assert Reservation.objects.count() == rows


@pytest.mark.parametrize(
    ("more", "code"),
    [
        ({"guest_phone": ""}, "reservation.phone_required"),
        ({"guest_phone": "12"}, "reservation.phone_invalid"),
        ({"time": "09:00", "date": "2026-10-14"}, "reservation.in_past"),
        ({"table": "5"}, "reservation.table_taken"),
    ],
)
def test_what_else_a_booking_lacks_is_refused_before_the_card(more, code):
    with_table_5_taken()
    assert (checked(BOOK, ANA | more), code_of(BOOK, ANA | more)) == (code, code)


def test_the_phone_and_the_email_of_the_card_chosen_count():
    open_week()
    set_rules(require_email=True)
    lucia = make_customer("Lucía", phone="+34600111222", email="lucia@bar.example")
    said = {"customer_id": str(lucia.pk), "date": ANA["date"], "time": "21:00", "party_size": 2}
    assert checked(BOOK, said) is None


@pytest.mark.parametrize("write", ASKED)
def test_a_time_with_room_is_refused_nothing_and_the_check_writes_nothing(write):
    open_week()
    data = ASKED[write]()
    before = (Reservation.objects.count(), WaitlistEntry.objects.filter(reservation=None).count())
    assert checked(write, data) is None
    assert (Reservation.objects.count(), WaitlistEntry.objects.filter(reservation=None).count()) == before
    assert code_of(write, data) is None


@pytest.mark.parametrize("write", ASKED)
def test_a_full_slot_booked_knowingly_gets_its_card(write):
    with_its_slot_full()
    data = ASKED[write]() | {"overbook": True}
    assert checked(write, data) is None


def test_a_change_only_of_the_notes_is_not_judged_by_the_book():
    ended = make_reservation(status="completed")
    assert checked(CHANGE, {"id": str(ended.pk), "notes": "Vuelven en mayo"}) is None
    assert checked(CHANGE, {"id": str(ended.pk), "party_size": 6}) == "reservation.not_editable"


def test_a_place_on_the_waiting_list_already_converted_is_refused_before_the_card():
    entry = make_entry(reservation=make_reservation())
    assert checked(CONVERT, {"id": str(entry.pk)}) == "reservation.waitlist_converted"


def test_every_write_the_book_judges_has_a_check_that_judges_it():
    """A new write that books under the gate is checked too: the ones that ask it are the ones tried above."""
    asking = {
        op.name
        for op in registry.values()
        if op.app_label == "reservation" and op.kind == "command" and "judge" in inspect.getsource(op.fn)
    }
    assert asking == set(ASKED)
