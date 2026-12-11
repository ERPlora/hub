"""The read that finds the booking a write of the inbox takes by the words a person said, as that write finds it: its
number, or its customer and day. One booking fits: its id and how the diary names it; several: the refusal that names
them; none: the refusal the write gives. It asks for the permission of the writes it checks, never the one to see the
inbox (hub#3364, ONLINE_BOOKING-F02 to F06, BASE-F97)."""

import dataclasses

import pytest
from django.utils import timezone
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import INTERNAL, registry

from apps.online_booking.tests.conftest import B, HUB_DB, TUESDAY, at, ctx_for, make_appointment, make_customer, run
from apps.online_booking.tests.test_assistant_card_records import LUCIAS, PABLOS, WEDNESDAY, make_salon
from base.tenancy.context import use_hub

pytestmark = HUB_DB

READ = "online_booking.booking.find"
#: The writes the read checks, each with its own permission.
WRITES = ("online_booking.confirm_booking", "online_booking.change_booking", "online_booking.delete_booking")
#: What the diary asks for to see every appointment, which a person who acts on a booking holds.
DIARY = {"appointment.view_appointment", "appointment.view_own_appointment"}


def found(data: dict, ctx=None) -> tuple[str, str]:
    answer = run(READ, data, ctx)
    return str(answer.id), answer.label


def refused(data: dict, ctx=None) -> str:
    with pytest.raises((Conflict, NotFound, PermissionDenied)) as refusal:
        run(READ, data, ctx)
    return refusal.value.code


def holding(*permissions: str):
    return ctx_for(permissions={*permissions, *DIARY})


def test_it_is_no_tool_of_the_assistant_nor_a_route():
    op = registry[READ]
    assert (op.kind, op.ai, op.expose_api, op.permission) == ("query", INTERNAL, False, None)


def test_a_booking_is_found_by_its_number_as_the_diary_names_it():
    salon = make_salon()
    assert found({"number": "apt-0002"}) == (str(salon.pablos.id), PABLOS["en"])
    assert found({"id": str(salon.lucias.id)}) == (str(salon.lucias.id), LUCIAS["en"])


def test_a_booking_is_found_by_its_customer_and_its_day_or_her_next_one():
    salon = make_salon()
    assert found({"customer": "lucía", "date": TUESDAY.isoformat()}) == (str(salon.lucias.id), LUCIAS["en"])
    assert found({"customer": "Pablo"}) == (str(salon.pablos.id), PABLOS["en"])


def test_the_label_is_in_the_readers_language():
    salon = make_salon()
    answer = run(READ, {"number": salon.lucias.number}, dataclasses.replace(ctx_for(), language="es"))
    assert answer.label == LUCIAS["es"]


def test_words_several_bookings_fit_are_refused_naming_them():
    salon = make_salon()
    ruiz = make_customer("Lucía Ruiz", phone="+34600555666")
    make_appointment(ruiz, salon.bea, [salon.cut], at(TUESDAY, "12:00"), number="APT-0003")
    assert refused({"customer": "Lucía", "date": TUESDAY.isoformat()}) == "online_booking.booking_ambiguous"
    assert refused({"customer": "Lucía"}) == "online_booking.booking_ambiguous"


def test_words_no_booking_fits_are_refused_as_the_write_refuses_them():
    salon = make_salon()
    assert refused({"number": "APT-9999"}) == "online_booking.booking_not_found"
    assert refused({"customer": "Marta"}) == "online_booking.booking_not_found"
    assert refused({"customer": "Pablo", "date": TUESDAY.isoformat()}) == "online_booking.booking_not_found"
    salon.lucias.deleted_at = timezone.now()
    salon.lucias.save(update_fields=["deleted_at"])
    assert refused({"number": salon.lucias.number}) == "online_booking.booking_not_found"


def test_an_appointment_not_booked_online_is_no_booking():
    salon = make_salon()
    counter = make_appointment(salon.lucias.customer, salon.ana, [salon.cut], at(WEDNESDAY, "09:00"), source="counter")
    assert refused({"number": counter.number}) == "online_booking.booking_not_found"


@pytest.mark.parametrize("permission", WRITES)
def test_whoever_may_do_one_of_the_writes_it_checks_reads_it(permission):
    salon = make_salon()
    assert found({"number": salon.lucias.number}, holding(permission)) == (str(salon.lucias.id), LUCIAS["en"])


def test_seeing_the_inbox_is_not_enough():
    salon = make_salon()
    with pytest.raises(PermissionDenied):
        run(READ, {"number": salon.lucias.number}, holding("online_booking.view_booking"))


def test_every_other_permission_of_the_app_together_is_not_enough():
    """Seeing the inbox, setting up the page and trying it out: none of them is a write it checks."""
    salon = make_salon()
    others = set(ctx_for().permissions) - set(WRITES)
    assert {"online_booking.view_booking", "online_booking.manage_settings", "online_booking.public"} <= others
    with pytest.raises(PermissionDenied):
        run(READ, {"number": salon.lucias.number}, ctx_for(permissions=others))


def test_a_booking_of_another_business_is_not_found(hub_b):
    salon = make_salon()
    assert found({"number": salon.lucias.number})[0] == str(salon.lucias.id)  # positive control
    with use_hub(hub_b):
        assert refused({"number": salon.lucias.number}, ctx_for(scope=B)) == "online_booking.booking_not_found"
