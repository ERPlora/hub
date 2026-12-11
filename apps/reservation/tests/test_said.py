"""The reads that find what a write of Reservations takes by the words a person said, as that write finds it: the
reservation a step of its status, a deletion, a change or a cancellation takes (on the guest's behalf, only hers), the
place on the waiting list and the table a booking or a change takes. One found, several or none; a table left out finds
nothing; and each read asks for the permission of the writes it checks, no other (hub#3364)."""

import pytest
from live.errors import Conflict, NotFound, PermissionDenied

from apps.reservation.apps import ReservationConfig

from .conftest import (
    HUB_DB,
    TOMORROW,
    WHEN,
    ctx_for,
    make_customer,
    make_entry,
    make_reservation,
    make_table,
    make_zone,
    run,
)

pytestmark = HUB_DB

NAMED = "reservation.reservation.named"
FIND = "reservation.reservation.find"
ENTRY = "reservation.waitlist.find"
TABLES = ("reservation.reservation.table", "reservation.reservation.new_table")
#: Each read with the permissions of the writes it checks: any one of them lets it in.
TAKEN_WITH = {
    NAMED: ("reservation.change_reservation", "reservation.delete_reservation"),
    FIND: ("reservation.change_reservation",),
    ENTRY: ("reservation.change_waitlistentry",),
    "reservation.reservation.table": ("reservation.add_reservation",),
    "reservation.reservation.new_table": ("reservation.change_reservation",),
}


@pytest.fixture
def cards():
    """Ana's and Luis's cards, Ana's reservation tomorrow at 21:00 on hers, and Luis Pérez on the waiting list."""
    ana, luis = make_customer("Ana García"), make_customer("Luis Pérez")
    return {"ana": ana, "luis": luis, "booking": make_reservation(customer_id=ana.id), "entry": make_entry()}


# ── The reservation, and the place on the waiting list ────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("read", [NAMED, FIND])
def test_a_reservation_said_by_its_guest_is_found_with_its_name_day_and_time(cards, read):
    found = run(read, {"guest": "Ana"})
    assert (found.id, found.label) == (cards["booking"].pk, f"Ana García · {WHEN['en']}")
    assert run(read, {"guest": "Ana", "day": TOMORROW.isoformat()}).id == cards["booking"].pk


@pytest.mark.parametrize("read", [NAMED, FIND])
def test_a_guest_with_several_reservations_asks_which_one(cards, read):
    make_reservation(guest_name="Ana Pérez")
    with pytest.raises(Conflict) as refused:
        run(read, {"guest": "Ana"})
    assert refused.value.code == "reservation.reservation_ambiguous"


def test_among_her_reservations_the_open_one_is_found_before_one_already_cancelled(cards):
    make_reservation(time="20:00", guest_name="Ana García", status="cancelled")
    assert run(NAMED, {"guest": "Ana"}).id == cards["booking"].pk


@pytest.mark.parametrize("read", [NAMED, FIND])
def test_a_guest_with_no_reservation_is_not_found(cards, read):
    with pytest.raises(NotFound) as refused:
        run(read, {"guest": "Marta"})
    assert refused.value.code == "reservation.reservation_not_found"


def test_a_place_on_the_waiting_list_is_found_by_its_guest_and_several_or_none_are_refused(cards):
    found = run(ENTRY, {"guest": "Luis"})
    assert (found.id, found.label) == (cards["entry"].pk, f"Luis Pérez · {WHEN['en']}")
    with pytest.raises(NotFound) as none:
        run(ENTRY, {"guest": "Marta"})
    make_entry(guest_name="Luis Gómez", guest_phone="+34600222444")
    with pytest.raises(Conflict) as several:
        run(ENTRY, {"guest": "Luis"})
    assert (none.value.code, several.value.code) == ("reservation.entry_not_found", "reservation.entry_ambiguous")


# ── On the guest's own behalf, only her reservation ───────────────────────────────────────────────────────────────────


def test_on_the_guests_behalf_her_own_reservation_is_found_though_another_guest_fits_the_words(cards):
    make_reservation(guest_name="Ana Pérez")
    assert run(FIND, {"guest": "Ana", "on_behalf_of": str(cards["ana"].id)}).id == cards["booking"].pk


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


@pytest.mark.parametrize("read", TABLES)
def test_a_table_said_by_its_number_and_zone_is_found_with_its_name_and_zone(room, read):
    found = run(read, {"table": "5", "zone": "Terr"})
    assert (found.id, found.label, found.zone_name) == (room["t5"].pk, "5 (Terrace)", "Terrace")
    assert run(read, {"table": "7"}).id == room["t7"].pk
    assert run(read, {"table_id": str(room["d5"].pk), "table": "7"}).id == room["d5"].pk


@pytest.mark.parametrize("read", TABLES)
def test_a_number_several_tables_have_asks_which_one(room, read):
    with pytest.raises(Conflict) as refused:
        run(read, {"table": "5"})
    assert refused.value.code == "table.table_ambiguous"


@pytest.mark.parametrize("read", TABLES)
@pytest.mark.parametrize(
    ("said", "code"), [({"table": "9"}, "table.table_not_found"), ({"table": "5", "zone": "Bar"}, "table.zone_not_found")]
)
def test_a_table_no_room_has_is_not_found(room, read, said, code):
    with pytest.raises(NotFound) as refused:
        run(read, said)
    assert refused.value.code == code


@pytest.mark.parametrize("read", TABLES)
@pytest.mark.parametrize("said", [{}, {"zone": "Terr"}])
def test_with_no_table_said_nothing_is_found(room, read, said):
    """A booking without a table: a zone alone says no table, as the booking takes none."""
    found = run(read, said)
    assert (found.id, found.label, found.zone_name) == (None, "", None)


# ── Who may read them: whoever may run a write they check, nobody else ────────────────────────────────────────────────

SAID = {NAMED: {"guest": "Ana"}, FIND: {"guest": "Ana"}, ENTRY: {"guest": "Luis"}}


@pytest.mark.parametrize(("read", "permissions"), TAKEN_WITH.items())
def test_each_read_lets_in_whoever_may_run_a_write_it_checks_though_they_see_nothing(cards, room, read, permissions):
    """A role of its own with only the write's permission, not even the one to see reservations."""
    for permission in permissions:
        assert run(read, SAID.get(read, {"table": "7"}), ctx_for(permissions={permission})).id is not None


@pytest.mark.parametrize(("read", "permissions"), TAKEN_WITH.items())
def test_each_read_refuses_whoever_holds_every_other_permission_of_the_app(cards, room, read, permissions):
    others = set(ReservationConfig.permissions) - set(permissions)
    with pytest.raises(PermissionDenied):
        run(read, SAID.get(read, {"table": "7"}), ctx_for(permissions=others | {"table.view_table", "customer.view"}))
