"""The reads that find what a write of Tables takes by the words a person said, as that write finds it: the table a
party sits at or a hold holds, the zone a new table goes in or a table moves to, the table a check moves to, the check
another joins and the customer put on a check. One found, several or none; a datum that may be left out finds nothing
when it is (hub#3364)."""

import pytest
from live.errors import Conflict, NotFound, PermissionDenied

from apps.table.tests.conftest import HUB_DB, ctx_for, make_customer, make_session, make_table, make_zone, run

pytestmark = HUB_DB


@pytest.fixture
def room():
    """Table 4 in the Terrace and in the Dining room, table 7 only in the Terrace."""
    terrace, dining = make_zone("Terrace"), make_zone("Dining room")
    return {
        "terrace": terrace,
        "dining": dining,
        "t4": make_table("4", zone=terrace),
        "d4": make_table("4", zone=dining),
        "t7": make_table("7", zone=terrace),
    }


# ── The table a party sits at or a hold holds ─────────────────────────────────────────────────────────────────────────


def test_a_table_said_by_its_number_and_zone_is_found_with_its_name_and_zone(room):
    found = run("table.table.find", {"table": "4", "zone": "Terr"})
    assert (found.id, found.label, found.zone_name) == (room["t4"].pk, "4 (Terrace)", "Terrace")
    assert run("table.table.find", {"table": "7"}).id == room["t7"].pk
    assert run("table.table.find", {"table_id": str(room["d4"].pk), "table": "7"}).id == room["d4"].pk


def test_a_number_several_tables_have_asks_which_one(room):
    with pytest.raises(Conflict) as refused:
        run("table.table.find", {"table": "4"})
    assert refused.value.code == "table.table_ambiguous"


def test_a_number_no_table_has_is_not_found(room):
    with pytest.raises(NotFound) as refused:
        run("table.table.find", {"table": "9"})
    assert refused.value.code == "table.table_not_found"


# ── The table a check moves to, and the check another joins ───────────────────────────────────────────────────────────


def test_the_table_a_check_moves_to_is_found_as_the_move_finds_it(room):
    found = run("table.session.destination", {"to_table": "4", "to_zone": "Dining"})
    assert (found.id, found.label, found.zone_name) == (room["d4"].pk, "4 (Dining room)", "Dining room")
    with pytest.raises(Conflict) as several:
        run("table.session.destination", {"to_table": "4"})
    with pytest.raises(NotFound) as none:
        run("table.session.destination", {"to_table": "4", "to_zone": "Bar"})
    assert (several.value.code, none.value.code) == ("table.table_ambiguous", "table.zone_not_found")


def test_the_check_another_joins_is_found_by_its_table_or_by_its_own_id(room):
    kept = make_session(room["t7"])
    found = run("table.session.merge_target", {"into_table": "7"})
    assert (found.id, found.label, found.zone_name) == (room["t7"].pk, "7 (Terrace)", "Terrace")
    by_id = run("table.session.merge_target", {"into_session_id": str(kept.pk), "into_table": "4"})
    assert (by_id.id, by_id.label) == (kept.pk, "7 (Terrace)")
    with pytest.raises(Conflict) as several:
        run("table.session.merge_target", {"into_table": "4"})
    with pytest.raises(NotFound) as none:
        run("table.session.merge_target", {"into_table": "9"})
    assert (several.value.code, none.value.code) == ("table.table_ambiguous", "table.table_not_found")


# ── The zone a new table goes in, or a table moves to ─────────────────────────────────────────────────────────────────


@pytest.mark.parametrize(("read", "said", "by_id"), [
    ("table.zone.find", "zone", "zone_id"),
    ("table.table.new_zone", "move_to_zone", "move_to_zone_id"),
])
def test_a_zone_said_by_its_name_is_found_and_none_said_finds_nothing(room, read, said, by_id):
    found = run(read, {said: "terr"})
    assert (found.id, found.name) == (room["terrace"].pk, "Terrace")
    assert run(read, {by_id: str(room["dining"].pk)}).id == room["dining"].pk
    assert (run(read, {}).id, run(read, {}).name) == (None, "")


@pytest.mark.parametrize(("read", "said"), [("table.zone.find", "zone"), ("table.table.new_zone", "move_to_zone")])
def test_a_name_several_zones_fit_or_none_does_is_refused(room, read, said):
    with pytest.raises(Conflict) as several:
        run(read, {said: "r"})
    with pytest.raises(NotFound) as none:
        run(read, {said: "Bar"})
    assert (several.value.code, none.value.code) == ("table.zone_ambiguous", "table.zone_not_found")


# ── The customer put on a check ───────────────────────────────────────────────────────────────────────────────────────


def test_the_customer_said_is_found_as_seating_finds_it_and_none_said_finds_nothing():
    ana = make_customer("Ana García")
    make_customer("Ana Pérez")
    luis = make_customer("Luis Gómez")
    found = run("table.session.customer", {"customer": "Luis"})
    assert (found.id, found.name) == (luis.id, "Luis Gómez")
    assert run("table.session.customer", {"customer_id": str(ana.id)}).name == "Ana García"
    assert (run("table.session.customer", {}).id, run("table.session.customer", {}).name) == (None, "")
    with pytest.raises(Conflict) as several:
        run("table.session.customer", {"customer": "Ana"})
    with pytest.raises(NotFound) as none:
        run("table.session.customer", {"customer": "Marta"})
    assert (several.value.code, none.value.code) == ("customer.customer_ambiguous", "customer.customer_unavailable")


def test_whoever_may_not_put_a_customer_on_a_check_hears_so_before_one_is_found():
    """Seating seats without the customer when Customers refuses to put it: the read refuses first, so no card names a
    customer its yes would leave out, nor one whoever asks may not see. With none said there is nothing to refuse."""
    make_customer("Luis Gómez")
    waiter = ctx_for(role="hub_employee")
    no_customers = ctx_for(permissions={held for held in waiter.permissions if not held.startswith("customer.")})
    assert run("table.session.customer", {"customer": "Luis"}, waiter).name == "Luis Gómez"  # positive control
    with pytest.raises(PermissionDenied) as refused:
        run("table.session.customer", {"customer": "Luis"}, no_customers)
    assert refused.value.permission == "customer.manage"
    assert run("table.session.customer", {}, no_customers).id is None
