"""Moving a check to a Reserved table, or seating a parked one there, says whose party it is as seating does (TABLE-F15,
F24, F28): the reservation picked is the only one spent, and a walk-in leaves every reservation waiting.
"""

import uuid

import pytest
from live.models import OutboxEvent
from pydantic import ValidationError

from apps.table.models import Hold, TableSession

from .conftest import HUB_DB, ctx_for, make_hold, make_table, run
from .test_services import EMPLOYEE

pytestmark = HUB_DB

ANA, BEA = str(uuid.uuid7()), str(uuid.uuid7())


@pytest.fixture
def reserved():
    """Table 6, Reserved by Ana, by Bea and by hand for Pedro."""
    table = make_table("6", capacity=6)
    make_hold(table, starts_in=-50, ref=ANA, source="reservation", party_size=2, label="Ana")
    make_hold(table, starts_in=50, ref=BEA, source="reservation", party_size=4, label="Bea")
    make_hold(table, starts_in=20, ref="pedro", label="Pedro")
    return table


def move(table, **party):
    seated = run("table.session.open", {"table_id": str(make_table("3").id), "guests_count": 5}, ctx_for(EMPLOYEE))
    return run("table.session.transfer", {"id": str(seated.id), "to_table_id": str(table.id), **party}, ctx_for(EMPLOYEE))


def seat_again(table, **party):
    seated = run("table.session.open", {"table_id": str(make_table("3").id), "guests_count": 5}, ctx_for(EMPLOYEE))
    run("table.session.park", {"id": str(seated.id)}, ctx_for(EMPLOYEE))
    return run("table.session.restore", {"id": str(seated.id), "table_id": str(table.id), **party}, ctx_for(EMPLOYEE))


def bring_parked(table, **party):
    seated = run("table.session.open", {"table_id": str(make_table("3").id), "guests_count": 5}, ctx_for(EMPLOYEE))
    run("table.session.park", {"id": str(seated.id)}, ctx_for(EMPLOYEE))
    return run(
        "table.session.open", {"order_id": str(seated.order_id), "table_id": str(table.id), **party}, ctx_for(EMPLOYEE)
    )


WAYS = pytest.mark.parametrize(
    ("bring", "event"),
    [
        (move, "table.session.transferred"),
        (seat_again, "table.session.restored"),
        (bring_parked, "table.session.restored"),
    ],
)


def held() -> set[str]:
    return set(Hold.objects.filter(status="held").values_list("source_ref", flat=True))


def told(event: str) -> str | None:
    return OutboxEvent.objects.filter(name=event).latest("id").payload["reservation_id"]


@WAYS
def test_only_the_hold_of_the_reservation_picked_is_spent_and_the_event_names_it(reserved, bring, event):
    seated = bring(reserved, reservation_id=BEA)

    assert held() == {ANA, "pedro"}
    assert Hold.objects.get(source_ref=BEA).spent_by == TableSession.objects.get(pk=seated.id)
    assert told(event) == BEA
    assert seated.guests_count == 5


@WAYS
def test_a_walk_in_leaves_the_reservations_and_the_table_is_reserved_again_once_it_leaves(reserved, bring, event):
    seated = bring(reserved, walk_in=True)

    assert held() == {ANA, BEA}
    assert told(event) is None
    run("table.session.close", {"id": str(seated.id)}, ctx_for(EMPLOYEE))
    assert run("table.table.get", {"id": str(reserved.id)}).status == "reserved"


@WAYS
def test_without_saying_whose_party_it_is_every_hold_painting_the_table_is_spent(reserved, bring, event):
    bring(reserved)

    assert held() == set()
    assert told(event) is None


@pytest.mark.parametrize("bring", [move, seat_again])
def test_a_party_has_a_reservation_or_none_never_both(reserved, bring):
    with pytest.raises(ValidationError):
        bring(reserved, walk_in=True, reservation_id=ANA)


def test_splitting_the_check_of_a_walk_in_leaves_the_reservations_waiting(reserved):
    walk_in = run("table.session.open", {"table_id": str(reserved.id), "walk_in": True}, ctx_for(EMPLOYEE))

    run("table.session.split", {"id": str(walk_in.id)}, ctx_for(EMPLOYEE))

    assert held() == {ANA, BEA}
