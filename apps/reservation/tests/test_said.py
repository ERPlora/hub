"""The reads that find what a write of Reservations takes by the words a person said, as that write finds it: the
reservation a change or a cancellation takes (on the guest's behalf, only hers) and the table a booking or a change
takes. One found, several or none; a table left out finds nothing (hub#3364)."""

import pytest
from live.errors import Conflict, NotFound, PermissionDenied

from .conftest import HUB_DB, TOMORROW, WHEN, ctx_for, make_customer, make_reservation, make_table, make_zone, run

pytestmark = HUB_DB

FIND = "reservation.reservation.find"
TABLE = "reservation.reservation.table"


@pytest.fixture
def cards():
    """Ana's and Luis's cards, and Ana's reservation tomorrow at 21:00 on hers."""
    ana, luis = make_customer("Ana García"), make_customer("Luis Pérez")
    return {"ana": ana, "luis": luis, "booking": make_reservation(customer_id=ana.id)}


# ── The reservation a change or a cancellation takes ──────────────────────────────────────────────────────────────────


def test_a_reservation_said_by_its_guest_is_found_with_its_name_day_and_time(cards):
    found = run(FIND, {"guest": "Ana"})
    assert (found.id, found.label) == (cards["booking"].pk, f"Ana García · {WHEN['en']}")
    assert run(FIND, {"guest": "Ana", "day": TOMORROW.isoformat()}).id == cards["booking"].pk


def test_a_guest_with_several_reservations_asks_which_one(cards):
    make_reservation(guest_name="Ana Pérez")
    with pytest.raises(Conflict) as refused:
        run(FIND, {"guest": "Ana"})
    assert refused.value.code == "reservation.reservation_ambiguous"


def test_among_her_reservations_the_open_one_is_found_before_one_already_cancelled(cards):
    make_reservation(time="20:00", guest_name="Ana García", status="cancelled")
    assert run(FIND, {"guest": "Ana"}).id == cards["booking"].pk


def test_a_guest_with_no_reservation_is_not_found(cards):
    with pytest.raises(NotFound) as refused:
        run(FIND, {"guest": "Marta"})
    assert refused.value.code == "reservation.reservation_not_found"


def test_on_the_guests_behalf_her_own_reservation_is_found(cards):
    found = run(FIND, {"guest": "Ana", "on_behalf_of": str(cards["ana"].id)})
    assert found.id == cards["booking"].pk


@pytest.mark.parametrize("said", [{"guest": "Ana"}, {"guest": "Marta"}, {"guest": "Ana", "day": "2026-10-20"}])
def test_on_the_guests_behalf_anything_not_hers_is_one_refusal_that_names_nobody(cards, said):
    """Somebody else's, a missing one or one on another day: the same refusal, so a channel learns nothing."""
    make_reservation(guest_name="Ana Pérez")
    with pytest.raises(Conflict) as refused:
        run(FIND, {**said, "on_behalf_of": str(cards["luis"].id)})
    assert refused.value.code == "reservation.customer_mismatch"
    assert "Ana" not in refused.value.message


def test_on_the_guests_behalf_a_reservation_by_its_id_is_found_only_when_it_is_hers(cards):
    booking = str(cards["booking"].pk)
    assert run(FIND, {"id": booking, "on_behalf_of": str(cards["ana"].id)}).id == cards["booking"].pk
    with pytest.raises(Conflict) as refused:
        run(FIND, {"id": booking, "on_behalf_of": str(cards["luis"].id)})
    assert refused.value.code == "reservation.customer_mismatch"


# ── The table a booking or a change takes ─────────────────────────────────────────────────────────────────────────────


@pytest.fixture
def room():
    """Table 5 in the Terrace and in the Dining room, table 7 only in the Terrace."""
    terrace, dining = make_zone("Terrace"), make_zone("Dining room")
    return {"t5": make_table("5", zone=terrace), "d5": make_table("5", zone=dining), "t7": make_table("7", zone=terrace)}


def test_a_table_said_by_its_number_and_zone_is_found_with_its_name_and_zone(room):
    found = run(TABLE, {"table": "5", "zone": "Terr"})
    assert (found.id, found.label, found.zone_name) == (room["t5"].pk, "5 (Terrace)", "Terrace")
    assert run(TABLE, {"table": "7"}).id == room["t7"].pk
    assert run(TABLE, {"table_id": str(room["d5"].pk), "table": "7"}).id == room["d5"].pk


def test_a_number_several_tables_have_asks_which_one(room):
    with pytest.raises(Conflict) as refused:
        run(TABLE, {"table": "5"})
    assert refused.value.code == "table.table_ambiguous"


@pytest.mark.parametrize(
    ("said", "code"), [({"table": "9"}, "table.table_not_found"), ({"table": "5", "zone": "Bar"}, "table.zone_not_found")]
)
def test_a_table_no_room_has_is_not_found(room, said, code):
    with pytest.raises(NotFound) as refused:
        run(TABLE, said)
    assert refused.value.code == code


@pytest.mark.parametrize("said", [{}, {"zone": "Terr"}])
def test_with_no_table_said_nothing_is_found(room, said):
    """A booking without a table: a zone alone says no table, as the booking takes none."""
    found = run(TABLE, said)
    assert (found.id, found.label, found.zone_name) == (None, "", None)


def test_whoever_may_not_see_reservations_does_not_read_the_table_they_take(room):
    with pytest.raises(PermissionDenied):
        run(TABLE, {"table": "7"}, ctx_for(permissions={"table.view_table"}))
