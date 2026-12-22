"""Seating a reservation whose party already sat down from the floor plan (RESERVATION-F11 step 3, TABLE-F28): it is
marked with the check it had, whatever happened to that check since, and no other check opens. Nothing is mocked.
"""

import pytest
from live.errors import Conflict

from apps.reservation.models import Reservation
from apps.sale.models.orders import Order
from apps.table.models import TableSession

from .conftest import HUB_DB, THURSDAY, book, ctx_for, holds, make_slot, make_table, make_zone, open_week, pin_clock, run
from .test_integration_table import at, plan_status

pytestmark = HUB_DB

EMPLOYEE = "hub_employee"
DAY = "2026-10-15"


@pytest.fixture(autouse=True)
def week(db):
    open_week()
    make_slot(THURSDAY, "17:00", "20:00")


@pytest.fixture
def terrace(db):
    return make_table("5", zone=make_zone("Terrace"), capacity=4)


def confirmed(table, time="21:00", guest="Ana", phone="600111222"):
    out = book(table_id=str(table.id), time=time, guest_name=guest, guest_phone=phone)
    run("reservation.reservation.confirm", {"id": str(out.id)}, ctx_for(EMPLOYEE))
    return out


def seat(reservation):
    return run("reservation.reservation.seat", {"id": str(reservation.id)}, ctx_for(EMPLOYEE))


def from_the_plan(table):
    return run("table.session.open", {"table_id": str(table.id)}, ctx_for(EMPLOYEE))


def leave(session):
    run("table.session.close", {"id": str(session.id)}, ctx_for(EMPLOYEE))


def test_a_party_that_already_left_is_marked_without_opening_another_check(terrace, monkeypatch):
    ana = confirmed(terrace)
    pin_clock(monkeypatch, at(DAY, "20:50"))
    opened = from_the_plan(terrace)
    leave(opened)
    seated = seat(ana)
    assert (seated.status, seated.table_session_id, seated.check_open) == ("seated", opened.id, False)
    assert TableSession.objects.count() == 1
    assert Order.objects.count() == 1
    assert plan_status(terrace) == "available"
    done = run("reservation.reservation.complete", {"id": str(ana.id)}, ctx_for(EMPLOYEE))
    assert done.status == "completed"


def test_a_party_that_paid_is_marked_without_opening_another_check(terrace, monkeypatch):
    # Charging ends the check in Sales; Tables settles its own the next time somebody writes on that table.
    ana = confirmed(terrace)
    pin_clock(monkeypatch, at(DAY, "20:50"))
    opened = from_the_plan(terrace)
    Order.objects.filter(pk=TableSession.objects.get().order_id).update(status="completed", closed_at=at(DAY, "20:55"))
    seated = seat(ana)
    assert (seated.table_session_id, seated.check_open) == (opened.id, False)
    assert TableSession.objects.count() == 1


def test_a_party_still_at_the_table_says_its_check_is_open(terrace, monkeypatch):
    ana = confirmed(terrace)
    pin_clock(monkeypatch, at(DAY, "20:50"))
    opened = from_the_plan(terrace)
    seated = seat(ana)
    assert (seated.table_session_id, seated.check_open) == (opened.id, True)


def test_the_check_of_the_next_party_at_the_table_is_not_taken_for_theirs(terrace, monkeypatch):
    ana = confirmed(terrace)
    pin_clock(monkeypatch, at(DAY, "20:50"))
    hers = from_the_plan(terrace)
    leave(hers)
    others = from_the_plan(terrace)
    assert seat(ana).table_session_id == hers.id
    assert TableSession.objects.filter(status="open").get().id == others.id


def moved_to_the_bar(terrace, monkeypatch):
    """Ana's party, seated from the plan at table 5 and moved to the bar with its check."""
    bar = make_table("2", zone=make_zone("Bar"))
    ana = confirmed(terrace)
    pin_clock(monkeypatch, at(DAY, "20:50"))
    opened = from_the_plan(terrace)
    run("table.session.transfer", {"id": str(opened.id), "to_table_id": str(bar.id)}, ctx_for(EMPLOYEE))
    return ana, opened, bar


def test_a_party_moved_to_another_table_is_marked_and_its_first_table_stays_free(terrace, monkeypatch):
    ana, opened, bar = moved_to_the_bar(terrace, monkeypatch)
    assert seat(ana).table_session_id == opened.id
    assert (plan_status(terrace), plan_status(bar)) == ("available", "occupied")


def test_the_book_following_a_party_to_its_new_table_still_knows_it_sat(terrace, monkeypatch):
    ana, opened, bar = moved_to_the_bar(terrace, monkeypatch)
    run("reservation.reservation.update", {"id": str(ana.id), "table_id": str(bar.id)}, ctx_for(EMPLOYEE))
    assert seat(ana).table_session_id == opened.id
    assert TableSession.objects.filter(status="open").count() == 1


def test_a_party_that_already_sat_is_marked_though_its_table_is_out_of_service_now(terrace, monkeypatch):
    ana = confirmed(terrace)
    pin_clock(monkeypatch, at(DAY, "20:50"))
    opened = from_the_plan(terrace)
    leave(opened)
    run("table.table.update", {"id": str(terrace.id), "blocked": True})
    assert seat(ana).table_session_id == opened.id


# ── A spent hold that is not the party's: it still sits down ─────────────────────────────────────


def two_parties(terrace, monkeypatch):
    """Ana of 19:00 and Bea of 21:00 at table 5: Ana, late, is seated from the plan at 20:10, which spends both holds."""
    ana, bea = confirmed(terrace, "19:00"), confirmed(terrace, "21:00", "Bea", "600333444")
    pin_clock(monkeypatch, at(DAY, "20:10"))
    opened = from_the_plan(terrace)
    assert [hold.status for hold in holds(bea.id)] == ["consumed"]
    return ana, bea, opened


@pytest.mark.parametrize("ana_marked", [True, False])
def test_the_next_reservation_opens_its_own_check_when_the_first_party_left(terrace, monkeypatch, ana_marked):
    ana, bea, opened = two_parties(terrace, monkeypatch)
    if ana_marked:
        seat(ana)
    leave(opened)
    pin_clock(monkeypatch, at(DAY, "21:05"))
    seated = seat(bea)
    assert seated.table_session_id != opened.id
    assert seated.check_open is True
    assert plan_status(terrace) == "occupied"
    if not ana_marked:
        assert seat(ana).table_session_id == opened.id


@pytest.mark.parametrize("action", ["no_show", "cancel", "delete"])
def test_when_the_first_guest_did_not_come_the_party_that_sat_was_the_next_one(terrace, monkeypatch, action):
    ana, bea, opened = two_parties(terrace, monkeypatch)
    run(f"reservation.reservation.{action}", {"id": str(ana.id)})
    leave(opened)
    assert seat(bea).table_session_id == opened.id
    assert TableSession.objects.count() == 1


def test_a_reservation_moved_to_another_table_after_its_hold_was_spent_sits_there(terrace, monkeypatch):
    bar = make_table("2", zone=make_zone("Bar"))
    ana = confirmed(terrace)
    pin_clock(monkeypatch, at(DAY, "20:50"))
    walk_in = from_the_plan(terrace)
    run("reservation.reservation.update", {"id": str(ana.id), "table_id": str(bar.id)}, ctx_for(EMPLOYEE))
    seated = seat(ana)
    assert seated.table_session_id != walk_in.id
    assert plan_status(bar) == "occupied"


def test_a_reservation_put_off_after_its_hold_was_spent_sits_when_it_comes(terrace, monkeypatch):
    ana = confirmed(terrace)
    pin_clock(monkeypatch, at(DAY, "20:50"))
    walk_in = from_the_plan(terrace)
    leave(walk_in)
    run("reservation.reservation.update", {"id": str(ana.id), "date": "2026-10-22"}, ctx_for(EMPLOYEE))
    pin_clock(monkeypatch, at("2026-10-22", "21:00"))
    seated = seat(ana)
    assert seated.table_session_id != walk_in.id
    assert plan_status(terrace) == "occupied"


def test_a_refused_seat_at_a_table_taken_again_changes_nothing(terrace, monkeypatch):
    _, bea, opened = two_parties(terrace, monkeypatch)
    leave(opened)
    from_the_plan(terrace)
    with pytest.raises(Conflict) as caught:
        seat(bea)
    assert caught.value.code == "reservation.table_not_free"
    assert Reservation.objects.get(pk=bea.id).status == "confirmed"


def test_while_the_party_is_at_the_table_whoever_seats_it_says_whose_it_is(terrace, monkeypatch):
    # Ana has not come and nobody marked it yet: the party at the table is Bea's, and the host sees them there.
    _, bea, opened = two_parties(terrace, monkeypatch)
    seated = seat(bea)
    assert (seated.table_session_id, seated.check_open) == (opened.id, True)


def test_a_party_set_aside_by_hand_that_left_was_not_the_later_reservation(terrace, monkeypatch):
    bea = confirmed(terrace, "21:00", "Bea", "600333444")
    by_hand = {"source_ref": "pedro", "label": "Pedro", "party_size": 2}
    window = {"held_from": at(DAY, "20:00").isoformat(), "held_until": at(DAY, "20:45").isoformat()}
    run("table.hold.place", {"table_id": str(terrace.id), **window, **by_hand}, ctx_for(EMPLOYEE))
    pin_clock(monkeypatch, at(DAY, "20:10"))
    pedro = from_the_plan(terrace)
    leave(pedro)
    assert seat(bea).table_session_id != pedro.id
    assert plan_status(terrace) == "occupied"
