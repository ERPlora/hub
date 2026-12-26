"""Seating a Reserved table from the floor plan says whose party sits (TABLE-F28, RESERVATION-F11): one of the
reservations that paint the table, which is marked Seated with the check Tables opened, or none. One party, one
check: «Seat» on the reservation afterwards never opens a second one, nor leaves its party without one. Nothing is
mocked; the reaction runs as the relay delivers it.
"""

import pytest
from live.models import OutboxEvent

from apps.reservation import events
from apps.reservation.models import Reservation
from apps.sale.models.orders import Order
from apps.table.models import TableSession

from .conftest import A, HUB_DB, ctx_for, holds, make_table, make_zone, pin_clock, run
from .test_integration_table import at, plan_status
from .test_integration_table_gone import DAY, EMPLOYEE, confirmed, leave, seat, terrace, week

#: The book open on Thursday and table 5 of the terrace, the same as the tests of a party that already left.
__all__ = ["terrace", "week"]

pytestmark = HUB_DB


def from_the_plan(table, **party):
    """The floor plan seats the table, saying whose party it is: ``reservation_id`` or ``walk_in``."""
    return run("table.session.open", {"table_id": str(table.id), **party}, ctx_for(EMPLOYEE))


def delivered(seated, name="table.session.opened"):
    """The relay hands Reservations the event Tables recorded when it seated ``seated``."""
    event = OutboxEvent.objects.filter(name=name, payload__id=str(seated.id)).get()
    return events.react(A, event.name, event.payload)


def status_changes(reservation) -> int:
    return OutboxEvent.objects.filter(
        name="reservation.reservation.status_changed", payload__id=str(reservation.id), payload__status="seated"
    ).count()


def test_the_reservation_seated_from_the_plan_is_seated_with_its_check_and_the_other_one_waits(terrace, monkeypatch):
    # Ana of 19:00 never came and nobody marked it; Bea of 21:00 arrives at 20:50.
    ana, bea = confirmed(terrace, "19:00"), confirmed(terrace, "21:00", "Bea", "600333444")
    pin_clock(monkeypatch, at(DAY, "20:50"))
    opened = from_the_plan(terrace, reservation_id=str(bea.id))
    assert delivered(opened).changed == 1
    # The book says it once, also when the relay delivers the event again.
    assert delivered(opened).changed == 0
    assert status_changes(bea) == 1
    seated = Reservation.objects.get(pk=bea.id)
    assert (seated.status, seated.table_session_id) == ("seated", opened.id)
    assert Reservation.objects.get(pk=ana.id).status == "confirmed"
    assert [hold.status for hold in holds(ana.id)] == ["held"]
    leave(opened)
    done = run("reservation.reservation.complete", {"id": str(bea.id)}, ctx_for(EMPLOYEE))
    assert done.status == "completed"
    assert (TableSession.objects.count(), Order.objects.count()) == (1, 1)


def test_seat_pressed_before_the_plans_seat_reaches_the_book_opens_no_other_check(terrace, monkeypatch):
    _, bea = confirmed(terrace, "19:00"), confirmed(terrace, "21:00", "Bea", "600333444")
    pin_clock(monkeypatch, at(DAY, "20:50"))
    opened = from_the_plan(terrace, reservation_id=str(bea.id))
    leave(opened)
    seated = seat(bea)
    assert (seated.table_session_id, seated.check_open) == (opened.id, False)
    assert delivered(opened).changed == 0
    assert status_changes(bea) == 1
    # Ana's hold, never spent, still paints the table until her time is over.
    assert (TableSession.objects.count(), plan_status(terrace)) == (1, "reserved")


def test_a_walk_in_that_left_does_not_seat_the_reservation_and_its_party_gets_its_own_check(terrace, monkeypatch):
    ana = confirmed(terrace)
    pin_clock(monkeypatch, at(DAY, "20:10"))
    walk_in = from_the_plan(terrace, walk_in=True)
    assert delivered(walk_in).changed == 0
    pin_clock(monkeypatch, at(DAY, "20:50"))
    leave(walk_in)
    assert plan_status(terrace) == "reserved"
    pin_clock(monkeypatch, at(DAY, "21:00"))
    seated = seat(ana)
    assert seated.table_session_id != walk_in.id
    assert (seated.status, seated.check_open, plan_status(terrace)) == ("seated", True, "occupied")
    assert TableSession.objects.filter(status="open").get().id == seated.table_session_id


def test_seating_from_the_book_is_not_marked_twice_when_its_event_is_delivered(terrace, monkeypatch):
    ana = confirmed(terrace)
    pin_clock(monkeypatch, at(DAY, "20:50"))
    seated = seat(ana)
    opened = TableSession.objects.get(pk=seated.table_session_id)
    assert delivered(opened).changed == 0
    assert status_changes(ana) == 1


def test_a_check_that_did_not_spend_the_reservations_hold_does_not_seat_it(terrace, monkeypatch):
    # Named at a table the reservation does not hold: Tables spends nothing, and the book is left as it was.
    ana = confirmed(terrace)
    bar = make_table("2", zone=make_zone("Bar"))
    pin_clock(monkeypatch, at(DAY, "20:50"))
    elsewhere = from_the_plan(bar, reservation_id=str(ana.id))
    assert delivered(elsewhere).changed == 0
    assert Reservation.objects.get(pk=ana.id).status == "confirmed"


def moved_to(table, **party):
    """A party at the bar moved to ``table`` on the floor plan."""
    bar = from_the_plan(make_table("2", zone=make_zone("Bar")))
    return run("table.session.transfer", {"id": str(bar.id), "to_table_id": str(table.id), **party}, ctx_for(EMPLOYEE))


def seated_again_at(table, **party):
    """A check whose table was taken away, seated again at ``table``."""
    bar = from_the_plan(make_table("2", zone=make_zone("Bar")))
    run("table.session.park", {"id": str(bar.id)}, ctx_for(EMPLOYEE))
    return run("table.session.restore", {"id": str(bar.id), "table_id": str(table.id), **party}, ctx_for(EMPLOYEE))


WAYS = pytest.mark.parametrize(
    ("bring", "event"), [(moved_to, "table.session.transferred"), (seated_again_at, "table.session.restored")]
)


@WAYS
def test_a_reservations_party_brought_from_another_table_is_seated_in_the_book(terrace, monkeypatch, bring, event):
    ana, bea = confirmed(terrace, "19:00"), confirmed(terrace, "21:00", "Bea", "600333444")
    pin_clock(monkeypatch, at(DAY, "20:50"))
    brought = bring(terrace, reservation_id=str(bea.id))
    assert delivered(brought, event).changed == 1
    assert delivered(brought, event).changed == 0
    seated = Reservation.objects.get(pk=bea.id)
    assert (seated.status, seated.table_session_id) == ("seated", brought.id)
    assert Reservation.objects.get(pk=ana.id).status == "confirmed"
    assert [hold.status for hold in holds(ana.id)] == ["held"]


@WAYS
def test_a_walk_in_brought_from_another_table_leaves_the_table_to_its_reservation(terrace, monkeypatch, bring, event):
    ana = confirmed(terrace)
    pin_clock(monkeypatch, at(DAY, "20:10"))
    brought = bring(terrace, walk_in=True)
    assert delivered(brought, event).changed == 0
    leave(brought)
    assert (Reservation.objects.get(pk=ana.id).status, plan_status(terrace)) == ("confirmed", "reserved")
    assert seat(ana).table_session_id != brought.id
