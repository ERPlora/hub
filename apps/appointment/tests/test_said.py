"""The reads that find what a write of Appointments takes by the words a person said, as that write finds it: an
appointment by its number, the professional of a booking, a move, a series or a blocked period, the services of a
booking, the customer a booking is for and the one who asks herself to cancel or move hers. One record fits: its id and
its name; several: the refusal that names them; none: the refusal the write gives. Each one asks for what the writes it
checks ask for, any of them, and never for a permission to see that they do not ask for (hub#3364, BASE-F97)."""

import pytest
from django.apps import apps
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import INTERNAL, get, registry
from pydantic import ValidationError

from apps.schedule.queries.outputs import day_label

from .conftest import HUB_DB, MONDAY, at, ctx_for, make_appointment, make_customer, make_member, make_service, run

pytestmark = HUB_DB

ADD = "appointment.add_own_appointment"
CHANGE = "appointment.change_own_appointment"
#: What each read asks for: what the writes it checks ask for, any of them.
ASKED = {
    "appointment.appointment.find": (CHANGE, "appointment.delete_appointment"),
    "appointment.staff.find": (ADD, CHANGE, "appointment.manage_schedule"),
    "appointment.service.find": (ADD, CHANGE),
    "appointment.service.find_all": (ADD, CHANGE),
    "appointment.customer.find": (ADD,),
    "appointment.customer.asking": (CHANGE,),
}
READS = tuple(ASKED)
#: What each read is asked to find by somebody who may run it: nothing it finds here.
ASKING = {
    "appointment.appointment.find": {"number": "APT-TEST-9999"},
    "appointment.staff.find": {"staff": "Luis"},
    "appointment.service.find": {"service": "Pedicure"},
    "appointment.service.find_all": {"services": [{"service": "Pedicure"}]},
    "appointment.customer.find": {"customer": "Marta"},
    "appointment.customer.asking": {"on_behalf_of_customer": True, "customer": "Marta"},
}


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


def as_holding(read: str, permissions: set[str]):
    op = get(read)
    return op(ctx_for(permissions={"base.view_home", *permissions}), op.input.model_validate(ASKING[read]))


@pytest.mark.parametrize(("read", "permission"), [(read, held) for read, asked in ASKED.items() for held in asked])
def test_whoever_may_run_one_of_the_writes_it_checks_may_run_it_without_seeing_the_diary(read, permission):
    """One of the permissions of the writes it checks is enough, with none to see: it reaches its search (which finds
    nothing here), as the write itself does."""
    with pytest.raises((NotFound, Conflict)):
        as_holding(read, {permission})


@pytest.mark.parametrize("read", READS)
def test_every_other_permission_of_appointments_together_does_not_run_it(read):
    """Whoever sees the whole diary and may do everything else but the writes it checks hears nothing from it."""
    others = set(apps.get_app_config("appointment").permissions) - set(ASKED[read])
    assert "appointment.view_appointment" in others
    with pytest.raises(PermissionDenied):
        as_holding(read, others)


@pytest.mark.parametrize("read", READS)
def test_the_accountant_hears_nothing_from_any_of_them(read):
    op = get(read)
    with pytest.raises(PermissionDenied):
        op(ctx_for("hub_accountant"), op.input.model_validate(ASKING[read]))


def test_an_appointment_is_found_by_its_number_or_its_id_as_a_card_names_it(salon):
    made = make_appointment(salon.lucia, salon.ana, [salon.cut], at(MONDAY, "10:00"), number="APT-TEST-0001")
    answer = run("appointment.appointment.find", {"number": "apt-test-0001"})
    assert (answer.id, answer.label) == (made.id, f"Lucía Pérez · {day_label(MONDAY, 'en')} · 10:00\u202fAM · Ana López")
    assert run("appointment.appointment.find", {"id": str(made.id)}).id == made.id
    assert refused("appointment.appointment.find", {"number": "APT-TEST-9999"}) == "appointment.appointment_not_found"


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
    # A line given by its id alone is checked too: an id the catalog does not have draws no card.
    gone = {"service_id": "0192f0b2-4444-7000-8000-000000000004"}
    assert refused(read, {"services": [{"service": "mani"}, gone]}) == "service.service_not_found"


def test_no_services_said_finds_none(catalog):
    """A move that keeps its services names none: nothing to find."""
    answer = run("appointment.service.find_all", {})
    assert (answer.ids, answer.names) == ([], [])


@pytest.fixture
def customers():
    made = [make_customer(name, phone=phone) for name, phone in
            (("Luis Gómez", "+34600000001"), ("Ana García", "+34600000002"), ("Ana Pérez", "+34600000003"))]
    return {customer.name: str(customer.id) for customer in made}


def test_the_customer_of_a_booking_is_found_by_her_name_or_her_id(customers):
    read = "appointment.customer.find"
    assert found(read, {"customer": "Luis"}) == (customers["Luis Gómez"], "Luis Gómez")
    assert found(read, {"customer_id": customers["Ana Pérez"]}) == (customers["Ana Pérez"], "Ana Pérez")
    assert refused(read, {"customer": "Ana"}) == "customer.customer_ambiguous"
    assert refused(read, {"customer": "Marta"}) == "customer.customer_unavailable"
    assert found(read, {}) == (None, "")


def test_the_customer_who_asks_is_found_only_when_she_asks_herself(customers):
    """The team cancels or moves an appointment without her: the write takes no customer then, whatever is said."""
    read = "appointment.customer.asking"
    assert found(read, {"customer": "Ana"}) == (None, "")
    assert found(read, {"on_behalf_of_customer": True, "customer": "Luis"}) == (customers["Luis Gómez"], "Luis Gómez")
    assert refused(read, {"on_behalf_of_customer": True, "customer": "Ana"}) == "customer.customer_ambiguous"
    assert refused(read, {"on_behalf_of_customer": True, "customer": "Marta"}) == "customer.customer_unavailable"
