"""The reads that find what a write of Appointments takes by the words a person said, as that write finds it: the
professional of a booking, a move, a series or a blocked period, and the services of a booking. One record fits: its id
and its name; several: the refusal that names them; none: the refusal the write gives (hub#3364, BASE-F97)."""

import pytest
from live.errors import Conflict, NotFound
from live.operations import INTERNAL, registry
from pydantic import ValidationError

from .conftest import HUB_DB, make_member, make_service, run

pytestmark = HUB_DB

READS = ("appointment.staff.find", "appointment.service.find", "appointment.service.find_all")


def found(read: str, data: dict) -> tuple:
    answer = run(read, data)
    return str(answer.id) if answer.id else None, answer.name


def refused(read: str, data: dict) -> str:
    with pytest.raises((Conflict, NotFound)) as refusal:
        run(read, data)
    return refusal.value.code


@pytest.mark.parametrize("read", READS)
def test_each_read_is_no_tool_of_the_assistant_nor_a_route(read):
    op = registry[read]
    assert (op.kind, op.ai, op.expose_api) == ("query", INTERNAL, False)


@pytest.fixture
def team():
    return {member.full_name: str(member.id) for member in (make_member("Ana", "López"), make_member("Bea", "Ruiz"),
                                                             make_member("Bea", "Gil"))}


def test_a_professional_is_found_by_their_name_or_their_id(team):
    assert found("appointment.staff.find", {"staff": "ana"}) == (team["Ana López"], "Ana López")
    assert found("appointment.staff.find", {"staff_id": team["Bea Gil"]}) == (team["Bea Gil"], "Bea Gil")
    assert refused("appointment.staff.find", {"staff": "bea"}) == "staff.ambiguous_member"
    assert refused("appointment.staff.find", {"staff": "Carla"}) == "not_found"


def test_no_professional_said_finds_none(team):
    """A move that keeps its professional, or a block of the whole business, names nobody: nothing to find."""
    assert found("appointment.staff.find", {}) == (None, "")


@pytest.fixture
def catalog():
    made = {name: make_service(name) for name in ("Haircut", "Hair mask", "Manicure")}
    make_service("Perm", is_active=False)
    make_service("Massage", is_bookable=False)
    return {name: str(service.id) for name, service in made.items()}


def test_a_service_is_found_by_its_name_or_its_id_among_those_booked(catalog):
    assert found("appointment.service.find", {"service": "mani"}) == (catalog["Manicure"], "Manicure")
    assert found("appointment.service.find", {"service_id": catalog["Hair mask"]}) == (catalog["Hair mask"], "Hair mask")
    assert refused("appointment.service.find", {"service": "hair"}) == "service.service_ambiguous"
    assert refused("appointment.service.find", {"service": "Pedicure"}) == "service.service_not_found"


def test_a_service_nobody_may_book_is_refused_as_the_booking_refuses_it(catalog):
    """Archived or not bookable, it is said by its name: not «does not exist»."""
    assert refused("appointment.service.find", {"service": "Perm"}) == "appointment.service_not_bookable"
    assert refused("appointment.service.find", {"service": "Massage"}) == "appointment.service_not_bookable"


def test_a_service_is_said_by_its_id_or_its_name():
    with pytest.raises(ValidationError):
        run("appointment.service.find", {})


def test_the_services_of_a_booking_are_found_in_their_order(catalog):
    answer = run("appointment.service.find_all", {"services": [{"service": "mani"}, {"service_id": catalog["Haircut"]}]})
    assert ([str(each) for each in answer.ids], answer.names) == (
        [catalog["Manicure"], catalog["Haircut"]],
        ["Manicure", "Haircut"],
    )


def test_one_service_several_fit_or_none_does_refuses_them_all(catalog):
    read = "appointment.service.find_all"
    assert refused(read, {"services": [{"service": "mani"}, {"service": "hair"}]}) == "service.service_ambiguous"
    assert refused(read, {"services": [{"service": "mani"}, {"service": "Pedicure"}]}) == "service.service_not_found"


def test_no_services_said_finds_none(catalog):
    """A move that keeps its services names none: nothing to find."""
    answer = run("appointment.service.find_all", {})
    assert (answer.ids, answer.names) == ([], [])
