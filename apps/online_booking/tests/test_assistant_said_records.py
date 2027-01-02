"""A write of the inbox that takes a booking by the words a person said, its number or its customer and day, shows on
its card the booking it found, as the diary names it, never only those words: «confirm Lucía's booking» says «Lucía
Pérez · Tuesday, March 5, 2030 · 10:00 AM · Ana López». The write checks it with that same read before any card: words
several bookings fit, or none, draw no card and the model asks which one; and the yes holds only for the booking the
card showed (hub#3364, ONLINE_BOOKING-F02 to F06, BASE-F97)."""

import dataclasses

import pytest
from live.operations import get

from apps.appointment.models.appointments import Appointment
from apps.online_booking.schemas.bookings import BY_ITS_CUSTOMER, BY_ITS_NUMBER
from apps.online_booking.tests.conftest import HUB_DB, TUESDAY, at, ctx_for, make_appointment, make_customer
from apps.online_booking.tests.test_assistant_card_records import LUCIAS, PABLOS, WEDNESDAY, make_salon
from base import cards
from base.tests.test_assistant_yes_for_its_card import (
    no_card_but_the_model_hears,
    turn_as,
    unless_marked,
    yes_to_its_card,
)
from base.tests.test_services_assistant import call

pytestmark = HUB_DB

#: Each write of the inbox, with what else it needs beyond the booking.
WRITES = {
    "online_booking.booking.confirm": {},
    "online_booking.booking.complete": {},
    "online_booking.booking.no_show": {},
    "online_booking.booking.cancel": {"reason": "Called"},
    "online_booking.booking.delete": {},
}
#: The permission each write asks for.
PERMISSION = {
    "online_booking.booking.confirm": "online_booking.confirm_booking",
    "online_booking.booking.complete": "online_booking.change_booking",
    "online_booking.booking.no_show": "online_booking.change_booking",
    "online_booking.booking.cancel": "online_booking.change_booking",
    "online_booking.booking.delete": "online_booking.delete_booking",
}


def in_(language: str, ctx=None):
    return dataclasses.replace(ctx or ctx_for(), language=language)


def asking(ctx=None):
    """``ctx`` in Spanish, signed in as a name: a turn reads its person's profile, which the team's account of the
    conftest has no row of."""
    return dataclasses.replace(in_("es", ctx), actor="tester")


def shown(write: str, arguments: dict, language: str = "en", ctx=None) -> dict:
    card = cards.card(get(write), {**WRITES[write], **arguments}, language, in_(language, ctx))
    return {field["name"]: field["value"] for field in card["fields"]}


def asked(write: str, arguments: dict, ctx=None) -> dict:
    return turn_as(asking(ctx), call(write, {**WRITES[write], **arguments}))


def card_fields(plan: dict) -> list[tuple[str, object]]:
    return [(field["name"], field["value"]) for field in plan["confirm"]["fields"]]


@pytest.mark.parametrize("write", WRITES)
@pytest.mark.parametrize("language", ["es", "en"])
def test_a_booking_said_by_its_customer_is_shown_as_the_one_the_write_finds(write, language):
    """«lucía» is Lucía Pérez's booking of Tuesday; «Pablo», his next one: never the words said."""
    make_salon()
    assert shown(write, {"customer": "lucía", "date": TUESDAY.isoformat()}, language)["customer"] == LUCIAS[language]
    assert shown(write, {"customer": "Pablo"}, language)["customer"] == PABLOS[language]


@pytest.mark.parametrize("write", WRITES)
def test_a_booking_said_by_its_number_is_shown_as_the_one_the_write_finds(write):
    make_salon()
    assert shown(write, {"number": "apt-0002"})["number"] == PABLOS["en"]


def test_the_day_said_tells_apart_two_bookings_of_the_same_customer():
    """Lucía's bookings on Tuesday and on Wednesday: «Lucía's of Wednesday» is Wednesday's, never her next one."""
    salon = make_salon()
    make_appointment(salon.lucias.customer, salon.bea, [salon.cut], at(WEDNESDAY, "12:00"), number="APT-0005")
    said = shown("online_booking.booking.confirm", {"customer": "Lucía", "date": WEDNESDAY.isoformat()})
    assert said["customer"] == "Lucía Pérez · Wednesday, March 6, 2030 · 12:00\u202fPM · Bea Ruiz"
    assert shown("online_booking.booking.confirm", {"customer": "Lucía"})["customer"] == LUCIAS["en"]


def test_each_write_leaves_the_words_unread_beside_what_it_takes_the_booking_by():
    """The card's table of ``unless``: the number beside the id; the customer beside the id or the number."""
    writes = [get(write) for write in WRITES]
    assert unless_marked(writes, BY_ITS_NUMBER) == {(write, "number"): {"id"} for write in WRITES}
    assert unless_marked(writes, BY_ITS_CUSTOMER) == {(write, "customer"): {"id", "number"} for write in WRITES}


def test_beside_its_number_or_its_id_the_customer_said_is_neither_read_nor_shown():
    """The write takes the booking by its number (or its id) and does not look at the customer: the card shows the
    booking the number names, and no second one the customer's words would name."""
    salon = make_salon()
    by_number = shown("online_booking.booking.confirm", {"number": salon.lucias.number, "customer": "Pablo"})
    assert by_number == {"number": LUCIAS["en"]}
    by_id = shown("online_booking.booking.confirm", {"id": str(salon.lucias.id), "customer": "Pablo"})
    assert by_id == {"id": LUCIAS["en"]}


def test_the_customers_words_are_said_as_said_when_nobody_is_at_hand_to_read_them():
    """An automation's card reads nothing: the customer as written, never a booking found for somebody else."""
    make_salon()
    card = cards.card(get("online_booking.booking.confirm"), {"customer": "lucía"}, "en")
    assert {field["name"]: field["value"] for field in card["fields"]} == {"customer": "lucía"}


@pytest.mark.parametrize("write", WRITES)
def test_the_card_of_a_booking_said_by_words_names_the_one_found(write):
    make_salon()
    plan = asked(write, {"customer": "Pablo"})
    assert plan["confirm"]["operation"] == write
    assert ("customer", PABLOS["es"]) in card_fields(plan)


@pytest.mark.parametrize("write", WRITES)
def test_words_several_bookings_fit_draw_no_card_and_the_model_hears_it(write):
    salon = make_salon()
    ruiz = make_customer("Lucía Ruiz", phone="+34600555666")
    make_appointment(ruiz, salon.bea, [salon.cut], at(TUESDAY, "12:00"), number="APT-0003")
    no_card_but_the_model_hears(asked(write, {"customer": "Lucía"}), "online_booking.booking_ambiguous")


@pytest.mark.parametrize("write", WRITES)
@pytest.mark.parametrize("said", [{"customer": "Marta"}, {"number": "APT-9999"}], ids=["customer", "number"])
def test_words_no_booking_fits_draw_no_card(write, said):
    make_salon()
    no_card_but_the_model_hears(asked(write, said), "online_booking.booking_not_found")


@pytest.mark.parametrize("write", WRITES)
def test_whoever_may_do_the_write_but_not_see_the_inbox_gets_its_card(write):
    """A role of its own with every permission but the one to see the inbox: the check asks only for what its write asks
    for, so the card is drawn and names the booking found."""
    make_salon()
    held = set(ctx_for().permissions) - {"online_booking.view_booking"}
    plan = asked(write, {"customer": "Pablo"}, ctx_for(permissions=held))
    assert plan["confirm"]["operation"] == write
    assert ("customer", PABLOS["es"]) in card_fields(plan)


@pytest.mark.parametrize("write", WRITES)
def test_whoever_holds_only_the_writes_permission_of_the_app_gets_its_card(write):
    """Of Online booking, only the permission of that write (the diary's and the Hub's, as a role of the business)."""
    make_salon()
    others = {name for name in ctx_for().permissions if name.startswith("online_booking.")} - {PERMISSION[write]}
    plan = asked(write, {"customer": "Pablo"}, ctx_for(permissions=set(ctx_for().permissions) - others))
    assert plan["confirm"]["operation"] == write
    assert ("customer", PABLOS["es"]) in card_fields(plan)


@pytest.mark.parametrize("role", ["hub_employee", "hub_accountant"])
@pytest.mark.parametrize("write", WRITES)
def test_whoever_may_not_do_the_write_hears_no_booking_of_the_words(role, write):
    """The employee sees the inbox and may not act on it; the accountancy firm sees neither: no card, and no name of
    the booking. The full names, because the examples of other apps' tools may share a surname."""
    make_salon()
    plan = asked(write, {"customer": "Pablo"}, ctx_for(role))
    assert (plan["confirm"], plan["pending"]) == (None, [])
    assert [name for name in ("Pablo Ruiz", "Bea Ruiz") if name in str(plan)] == []


# ── The yes holds only for the booking the card showed ────────────────────────────────────────────────────────────────


def test_the_yes_confirms_the_booking_its_card_showed():
    """Positive control: nothing changed between the card and the yes."""
    salon = make_salon()
    Appointment.objects.filter(pk=salon.pablos.pk).update(status="pending")
    done = yes_to_its_card(asking(), "online_booking.booking.confirm", {"customer": "Pablo"})
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert Appointment.objects.get(pk=salon.pablos.pk).status == "confirmed"


def test_the_yes_cancels_nothing_when_an_earlier_booking_of_hers_comes_in_before_it():
    """«Pablo» showed his booking of Wednesday; before the yes another one of his comes in for Tuesday, his next one
    now: the yes cancels neither, and the card it shows now names Tuesday's."""
    salon = make_salon()
    pablo = salon.pablos.customer

    def earlier():
        make_appointment(pablo, salon.ana, [salon.cut], at(TUESDAY, "09:00"), number="APT-0004")

    done = yes_to_its_card(asking(), "online_booking.booking.cancel", {"customer": "Pablo", "reason": "Called"},
                           meanwhile=earlier)
    assert done["executed"] == []
    assert card_fields(done)[0] == ("customer", "Pablo Ruiz · martes, 5 de marzo de 2030 · 9:00 · Ana López")
    assert Appointment.objects.filter(status="cancelled").count() == 0
    assert Appointment.objects.get(pk=salon.pablos.pk).start == at(WEDNESDAY, "17:30")
