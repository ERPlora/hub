"""The hold a reservation keeps on its table (``table.hold.by_reservation``), found while it holds it, and the tables set
aside by hand (``table.hold.list``), found by their table, their name or their day until they are released or over."""

import datetime as dt
import uuid

import pytest
from live.errors import Conflict, NotFound, PermissionDenied

from apps.table.models import Hold
from base.tenancy.context import use_hub

from .conftest import HUB_DB, B, ctx_for, make_hold, make_table, make_zone, run

pytestmark = [HUB_DB, pytest.mark.usefixtures("noon")]


def test_a_reservation_is_found_by_the_hold_it_keeps_on_its_table():
    """Tables knows a reservation of Reservations only by its hold: the name it paints on the table, while it holds."""
    booking, released, manual = uuid.uuid7(), uuid.uuid7(), uuid.uuid7()
    table = make_table("2", zone=make_zone("Terrace"))
    make_hold(table, source="reservation", ref=str(booking), label="Pedro")
    make_hold(table, source="reservation", ref=str(released), label="", status="released")
    make_hold(table, source="manual", ref=str(manual), label="Luis")
    held = run("table.hold.by_reservation", {"reservation_id": str(booking)})
    assert (held.label, held.table_id, held.source, held.status) == ("Pedro", table.id, "reservation", "held")
    for gone in (released, manual, uuid.uuid7()):
        with pytest.raises(NotFound) as missing:
            run("table.hold.by_reservation", {"reservation_id": str(gone)})
        assert missing.value.code == "table.hold_not_found"


def test_a_hold_whose_time_is_over_holds_nothing_even_before_the_sweep():
    booking = uuid.uuid7()
    make_hold(make_table("2"), source="reservation", ref=str(booking), label="Pedro", starts_in=-180, lasts=60)
    with pytest.raises(NotFound):
        run("table.hold.by_reservation", {"reservation_id": str(booking)})


def by_hand(table, ref: str, label: str, start: str, end: str, **fields):
    """A hold set aside by hand on ``table`` between two moments of the business's clock (Madrid)."""
    return Hold.objects.create(
        table=table,
        source=fields.pop("source", "manual"),
        source_ref=ref,
        label=label,
        held_from=dt.datetime.fromisoformat(start),
        held_until=dt.datetime.fromisoformat(end),
        **fields,
    )


def found(**params) -> list[str]:
    return [row.source_ref for row in run("table.hold.list", params).rows]


@pytest.fixture
def set_aside():
    """Table 12 of the room for Pedro on the 1st of January, and table 12 of the terrace for José the night before,
    past midnight; and what is no longer set aside by hand on table 12 of the room."""
    room, terrace = make_table("12", zone=make_zone("Sala")), make_table("12", zone=make_zone("Terraza"))
    by_hand(room, "pedro", "Pedro", "2027-01-01T21:00+01:00", "2027-01-01T23:00+01:00", party_size=4)
    by_hand(terrace, "jose", "José", "2026-12-31T22:00+01:00", "2027-01-01T01:00+01:00")
    by_hand(room, "booked", "Pedro", "2027-01-01T13:00+01:00", "2027-01-01T15:00+01:00", source="reservation")
    by_hand(room, "released", "Pedro", "2027-01-01T13:00+01:00", "2027-01-01T15:00+01:00", status="released")
    by_hand(room, "over", "Pedro", "2020-01-01T13:00+01:00", "2020-01-01T15:00+01:00")
    return room


def test_a_table_set_aside_is_found_by_its_table_its_name_or_its_day(set_aside):
    assert found() == ["jose", "pedro"]
    assert found(label="pedro") == ["pedro"]
    assert found(label="jose") == ["jose"]
    assert found(table="12", zone="Sala") == ["pedro"]
    assert found(zone="Terraza") == ["jose"]
    assert found(day="2027-01-01") == ["jose", "pedro"]
    assert found(day="2026-12-31") == ["jose"]
    assert found(day="2027-01-02") == []
    assert found(label="Luis") == []


def test_what_is_found_says_its_table_with_its_zone_and_the_reference_a_release_takes(set_aside):
    [row] = run("table.hold.list", {"label": "Pedro"}).rows
    assert (row.table_label, row.source, row.source_ref, row.label, row.party_size) == (
        "12 (Sala)", "manual", "pedro", "Pedro", 4,
    )
    run("table.hold.release", {"source": row.source, "source_ref": row.source_ref})
    assert found(label="Pedro") == []


def test_a_number_two_zones_have_asks_for_the_zone(set_aside):
    with pytest.raises(Conflict) as refused:
        found(table="12")
    assert refused.value.code == "table.table_ambiguous"


def test_seeing_what_is_set_aside_asks_to_see_the_tables(set_aside):
    with pytest.raises(PermissionDenied):
        run("table.hold.list", {}, ctx_for(permissions={"table.view_zone"}))


def test_what_one_business_sets_aside_is_not_found_in_another(set_aside, hub_b):
    with use_hub(hub_b):
        assert run("table.hold.list", {}, ctx_for("hub_admin", scope=B)).rows == []
