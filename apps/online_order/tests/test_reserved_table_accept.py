"""The first order of a Reserved table (ONLINE_ORDER-F05, TABLE-F28): the party ordering from the table's QR is the
reservation's, so the check its order opens seats that reservation, as a check opened on a reserved table does in the
till. Accepted by the staff or on its own, Reservations marks it Seated with that check; with two reservations painting
the table, the one whose time is nearest. Nothing is mocked; the reaction runs as the relay delivers it.
"""

import pytest

from apps.customer.queries.orders import linked_customer_id
from apps.reservation.models import Reservation
from apps.reservation.tests.conftest import NOW, THURSDAY, holds, make_slot, make_table, make_zone, open_week, pin_clock
from apps.reservation.tests.test_integration_plan_names_the_party import delivered
from apps.reservation.tests.test_integration_table import at
from apps.reservation.tests.test_integration_table_gone import DAY, confirmed
from apps.table.models import TableSession

from .conftest import HUB_DB, dish, employee, regenerate, run, send

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a")]


@pytest.fixture
def terrace(monkeypatch):
    """Table 5 of the terrace, with the book open on Thursday from 17:00, as the reservations' own tests have it."""
    pin_clock(monkeypatch, NOW)
    open_week()
    make_slot(THURSDAY, "17:00", "20:00")
    return make_table("5", zone=make_zone("Terrace"), capacity=4)


def ordered_at(monkeypatch, table, time: str, dishes):
    """The table's QR sends an order on ``DAY`` at ``time``."""
    code = regenerate(table)
    pin_clock(monkeypatch, at(DAY, time))
    return send(code, dish(dishes["cola"]))


def seated_session() -> TableSession:
    return TableSession.objects.get(status="open")


def test_accepting_it_seats_the_reservation_with_the_check_it_opens(terrace, monkeypatch, dishes):
    ana = confirmed(terrace)
    sent = ordered_at(monkeypatch, terrace, "20:50", dishes)
    run("online_order.order.accept", {"id": str(sent.id)}, employee())
    session = seated_session()
    assert delivered(session).changed == 1
    seated = Reservation.objects.get(pk=ana.id)
    assert (seated.status, seated.table_session_id) == ("seated", session.id)


def test_accepted_on_its_own_it_seats_the_reservation_too(terrace, monkeypatch, dishes):
    run("online_order.settings.update", {"auto_accept": True})
    ana = confirmed(terrace)
    assert ordered_at(monkeypatch, terrace, "20:50", dishes).status == "accepted"
    session = seated_session()
    assert delivered(session).changed == 1
    seated = Reservation.objects.get(pk=ana.id)
    assert (seated.status, seated.table_session_id) == ("seated", session.id)


@pytest.mark.parametrize("on_its_own", [False, True], ids=["by_the_staff", "on_its_own"])
def test_the_check_it_opens_is_in_the_reservation_s_customer_s_name(terrace, monkeypatch, dishes, on_its_own):
    if on_its_own:
        run("online_order.settings.update", {"auto_accept": True})
    ana = confirmed(terrace)
    sent = ordered_at(monkeypatch, terrace, "20:50", dishes)
    if not on_its_own:
        run("online_order.order.accept", {"id": str(sent.id)}, employee())
    customer_id = Reservation.objects.get(pk=ana.id).customer_id
    assert customer_id is not None
    assert linked_customer_id(seated_session().order_id) == customer_id


def test_with_two_reservations_the_one_whose_time_is_nearest_is_seated_and_the_other_waits(terrace, monkeypatch, dishes):
    # Ana of 19:00 never came and nobody marked it; Bea of 21:00 sits down at 20:50 and orders from the QR.
    ana, bea = confirmed(terrace, "19:00"), confirmed(terrace, "21:00", "Bea", "600333444")
    sent = ordered_at(monkeypatch, terrace, "20:50", dishes)
    run("online_order.order.accept", {"id": str(sent.id)}, employee())
    assert delivered(seated_session()).changed == 1
    assert Reservation.objects.get(pk=bea.id).status == "seated"
    assert Reservation.objects.get(pk=ana.id).status == "confirmed"
    assert [hold.status for hold in holds(ana.id)] == ["held"]
