"""What a booking is made of: its services, its professional and the lines it freezes."""

from apps.appointment.queries.booking import keeps_of, lines_for, margin_of

from .conftest import HUB_DB, assign, with_margin, with_processing

pytestmark = HUB_DB


def test_a_line_keeps_the_professionals_own_price_and_length_and_without_one_the_services(salon):
    assign(salon.cut, salon.ana, price=2500, duration=45)

    def frozen(member):
        lines = lines_for(member, [salon.cut, salon.colour])
        return [(line["name"], line["price"], line["duration_minutes"], line["position"]) for line in lines]

    assert frozen(salon.ana) == [("Haircut", 2500, 45, 0), ("Colour", 4500, 60, 1)]
    assert frozen(None) == [("Haircut", 2000, 30, 0), ("Colour", 4500, 60, 1)]


def test_a_booking_keeps_the_largest_margin_of_its_services_once_and_none_without_services(salon):
    with_margin(salon.cut, 10)
    with_margin(salon.colour, 15)
    assert (margin_of([salon.cut, salon.colour]), margin_of([salon.cut]), margin_of([])) == (15, 10, 0)


def test_a_line_freezes_the_processing_time_while_the_professionals_own_length_leaves_an_application(salon):
    with_processing(salon.colour, 30, 15)
    assign(salon.colour, salon.ana, duration=50)
    assign(salon.colour, salon.bea, duration=45)

    def phases(member):
        line = lines_for(member, [salon.colour])[0]
        return line["duration_minutes"], line["processing_minutes"], line["finishing_minutes"]

    assert (phases(None), phases(salon.ana), phases(salon.bea)) == ((60, 30, 15), (50, 30, 15), (45, 0, 0))


def test_a_booking_keeps_its_margin_and_frees_the_processing_of_each_service_in_turn(salon):
    with_margin(salon.colour, 10)
    with_processing(salon.colour, 30, 15)
    keeps = keeps_of(lines_for(None, [salon.cut, salon.colour]))
    assert (keeps.margin, keeps.processing) == (10, ((45, 30),))
    assert keeps_of([]) == keeps_of(lines_for(None, [salon.cut]))
