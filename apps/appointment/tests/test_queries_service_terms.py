"""What each offered service costs and lasts booked with no professional chosen (``appointment.service.terms``): the
terms of whoever does it, «from» the lowest when they do not all charge the same, and the service's length when they do
not all take the same, as the booking page tells them."""

import pytest
from live.errors import PermissionDenied

from apps.appointment.queries.booking import unchosen_terms, who_does

from .conftest import HUB_DB, assign, ctx_for, make_member, make_service, run

pytestmark = HUB_DB


def terms(**page) -> dict[str, tuple[int, str, int]]:
    out = run("appointment.service.terms", page, role="hub_employee")
    return {row.id: (row.price, row.pricing_type, row.duration_minutes) for row in out.rows}


def test_each_service_is_told_at_the_terms_of_whoever_does_it(salon):
    assign(salon.cut, salon.ana, price=3500, duration=75)
    assign(salon.colour, salon.ana, price=5000)
    assign(salon.colour, salon.bea)
    beard = make_service("Beard", price=1200, duration=15)
    assert terms() == {
        salon.cut.id: (3500, "fixed", 75),
        salon.colour.id: (4500, "from", 60),
        beard.id: (1200, "fixed", 15),
    }


def test_a_length_that_depends_on_who_does_it_is_the_service_s(salon):
    assign(salon.cut, salon.ana, duration=45)
    assign(salon.cut, salon.bea)
    assert terms()[salon.cut.id] == (2000, "fixed", 30)


def test_an_archived_service_is_not_told_and_the_rest_comes_in_pages(salon):
    salon.colour.is_active = False
    salon.colour.save(update_fields=["is_active"])
    make_service("Beard", price=1200, duration=15)
    out = run("appointment.service.terms", {"limit": 1, "offset": 1})
    assert ([row.price for row in out.rows], out.total) == ([2000], 2)


def test_a_free_service_is_free_whatever_its_professional_still_charges(salon):
    salon.cut.pricing_type = "free"
    salon.cut.save(update_fields=["pricing_type"])
    assign(salon.cut, salon.ana, price=2500)
    assert unchosen_terms(salon.cut, who_does([salon.cut])[salon.cut.id]) == (0, "free", 30)


def test_without_a_professional_to_do_it_the_service_is_told_as_its_record_keeps_it(salon):
    gone = make_member("Ana", "Gone", status="terminated")
    assign(salon.cut, gone, price=9900)
    salon.ana.is_bookable = salon.bea.is_bookable = False
    for member in (salon.ana, salon.bea):
        member.save(update_fields=["is_bookable"])
    assert terms()[salon.cut.id] == (2000, "fixed", 30)


def test_it_asks_for_the_right_to_see_the_availability(salon):
    with pytest.raises(PermissionDenied):
        run("appointment.service.terms", {}, permissions=set())
    assert ctx_for("hub_employee").has("appointment.view_schedule")
