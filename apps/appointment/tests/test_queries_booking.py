"""What a booking is made of: its services, its professional and the lines it freezes."""

from apps.appointment.queries.booking import bookable_members, lines_for, margin_of, who_does

from .conftest import HUB_DB, assign, with_margin

pytestmark = HUB_DB


def test_a_line_keeps_the_professionals_own_price_and_length_and_without_one_the_services(salon):
    assign(salon.cut, salon.ana, price=2500, duration=45)

    def frozen(member):
        lines = lines_for(member, [salon.cut, salon.colour])
        return [(line["name"], line["price"], line["duration_minutes"], line["position"]) for line in lines]

    assert frozen(salon.ana) == [("Haircut", 2500, 45, 0), ("Colour", 4500, 60, 1)]
    assert frozen(None) == [("Haircut", 2000, 30, 0), ("Colour", 4500, 60, 1)]


def test_a_free_service_is_booked_at_nothing_though_it_or_the_professional_still_has_a_price(salon):
    salon.cut.pricing_type = "free"
    salon.cut.save(update_fields=["pricing_type"])
    assign(salon.cut, salon.ana, price=2500, duration=45)

    def frozen(member):
        return [(line["price"], line["duration_minutes"]) for line in lines_for(member, [salon.cut, salon.colour])]

    assert frozen(salon.ana) == [(0, 45), (4500, 60)]
    assert frozen(None) == [(0, 30), (4500, 60)]


def test_each_service_is_done_by_those_assigned_to_it_and_by_the_whole_team_when_nobody_is(salon):
    own = assign(salon.cut, salon.ana, price=2500)
    services = [salon.cut, salon.colour]
    doing = who_does(services)
    assert doing[salon.cut.id] == [(salon.ana, own)]
    assert doing[salon.colour.id] == [(salon.ana, None), (salon.bea, None)]
    assert [bookable_members([service]) for service in services] == [[salon.ana], [salon.ana, salon.bea]]
    assert bookable_members(services) == [salon.ana]


def test_a_booking_keeps_the_largest_margin_of_its_services_once_and_none_without_services(salon):
    with_margin(salon.cut, 10)
    with_margin(salon.colour, 15)
    assert (margin_of([salon.cut, salon.colour]), margin_of([salon.cut]), margin_of([])) == (15, 10, 0)
