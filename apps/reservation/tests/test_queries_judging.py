"""The rules a write that books and its check share (RESERVATION-F06, F08, F16)."""

import inspect

import pytest
from live.errors import Conflict
from live.operations import registry

from apps.reservation.queries.business import current_settings
from apps.reservation.queries.judging import judged_change
from apps.reservation.schemas.reservations import ReservationPatchIn
from apps.reservation.tests.conftest import HUB_DB, ctx_for, make_reservation, make_table, open_week
from apps.reservation.tests.test_queries_checks import ASKED

pytestmark = HUB_DB


def change(reservation, **data):
    return judged_change(ctx_for(), current_settings(), ReservationPatchIn(id=reservation.pk, **data), reservation)


def test_a_change_is_only_what_differs_from_the_reservation():
    open_week()
    reservation = make_reservation(party_size=2, guest_phone="+34600111222")
    same = change(reservation, party_size=2, guest_phone="600 111 222")
    assert (same.fields, same.table_changed) == ({}, False)
    other = change(reservation, party_size=3, table_id=make_table("5").pk)
    assert (other.fields, other.table_changed, other.table.number) == ({"party_size": 3}, True, "5")
    assert (reservation.party_size, reservation.table_id) == (2, None)


def test_a_reservation_that_is_over_changes_only_its_notes():
    ended = make_reservation(status="completed")
    assert change(ended, notes="Vuelven en mayo").fields == {"notes": "Vuelven en mayo"}
    with pytest.raises(Conflict) as refused:
        change(ended, party_size=6)
    assert refused.value.code == "reservation.not_editable"


def test_every_write_the_book_judges_has_a_check_that_judges_it():
    """A new write that books under the gate is checked too: the ones that ask it are the ones tried above."""
    asking = {
        op.name
        for op in registry.values()
        if op.app_label == "reservation" and op.kind == "command" and "judge" in inspect.getsource(op.fn)
    }
    assert asking == set(ASKED)
