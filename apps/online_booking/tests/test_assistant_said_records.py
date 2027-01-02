"""A write of the inbox that takes a booking by the words a person said, its number or its customer and day, shows on
its card the booking it found, as the diary names it, never only those words: «confirm Lucía's booking» says «Lucía
Pérez · Tuesday, March 5, 2030 · 10:00 AM · Ana López». The write checks it with that same read before any card: words
several bookings fit, or none, draw no card and the model asks which one; and the yes holds only for the booking the
card showed (hub#3364, ONLINE_BOOKING-F02 to F06, BASE-F97)."""

import dataclasses

import pytest
from live.operations import get

from apps.online_booking.schemas.bookings import BY_ITS_CUSTOMER, BY_ITS_NUMBER
from apps.online_booking.tests.conftest import HUB_DB, TUESDAY, at, ctx_for, make_appointment
from apps.online_booking.tests.test_assistant_card_records import LUCIAS, PABLOS, WEDNESDAY, make_salon
from base import cards
from base.tests.test_assistant_yes_for_its_card import (
    unless_marked,
)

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


# ── The yes holds only for the booking the card showed ────────────────────────────────────────────────────────────────


