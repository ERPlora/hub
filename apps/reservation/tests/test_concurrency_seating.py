"""Two people seating at once a party that already sat down from the floor plan and left (RESERVATION-F11): real
sessions in threads, real row locks. Its check is marked once and no other opens."""

import pytest
from django.db import transaction

from apps.reservation.models import Reservation
from apps.table.models import TableSession
from base.tenancy import context
from base.tenancy.tests.concurrency import at_once, in_a_thread, waits_for_this_session

from .conftest import HUB_DB_COMMITTED, THURSDAY, make_slot, make_table, open_week, pin_clock
from .test_integration_table import at
from .test_integration_table_gone import DAY, confirmed, from_the_plan, leave, seat

#: Several sessions of the business at once, each committing: its plan has room for them all.
pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("plan_with_room")]


def test_pressing_seat_twice_at_once_marks_it_once_and_opens_no_check(monkeypatch):
    open_week()
    table = make_table("5")
    ana = confirmed(table)
    pin_clock(monkeypatch, at(DAY, "20:50"))
    opened = from_the_plan(table)
    leave(opened)
    results = at_once(*[lambda: seat(ana)] * 3)
    assert sorted(getattr(result, "code", "ok") for result in results) == [
        "ok",
        "reservation.illegal_transition",
        "reservation.illegal_transition",
    ]
    assert Reservation.objects.get().table_session_id == opened.id
    assert TableSession.objects.count() == 1


def test_two_reservations_that_share_the_check_at_the_table_do_not_both_get_it(monkeypatch):
    # Seating from the floor plan spent both holds: whoever is marked first has the check, the other is told.
    open_week()
    make_slot(THURSDAY, "17:00", "20:00")
    table = make_table("5")
    ana, bea = confirmed(table, "19:00"), confirmed(table, "21:00", "Bea", "600333444")
    pin_clock(monkeypatch, at(DAY, "20:10"))
    opened = from_the_plan(table)
    results: list = [None]
    with transaction.atomic(using=context.current_alias()):
        assert seat(ana).table_session_id == opened.id
        other = in_a_thread(lambda: seat(bea), results)
        assert waits_for_this_session(other)
    other.join(30)
    assert results[0].code == "reservation.table_not_free"
    assert Reservation.objects.get(pk=bea.id).table_session_id is None
