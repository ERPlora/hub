"""A write of Reservations that takes a reservation, a waiting-list entry or a table by the words a person said shows
on its card the one it found, never only those words: «cancel Ana's booking» says «Ana García · 15 oct 2026 · 21:00»
and «table 5 of the terrace» says «5 (Terrace)». The card reads each of them as the write will find it, and the write
checks them with that same read before any card: words several fit, or none, draw no card and the model asks which
one; and the yes holds only for what the card showed (hub#3364, RESERVATION-F07 to F12, F15, F16, F18, F20, BASE-F97).
"""

import datetime as dt

import pytest
from live.operations import get

from apps.reservation.models import Reservation
from base import assistant
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

from .conftest import (
    HUB_DB,
    TOMORROW,
    WHEN,
    ctx_for,
    make_customer,
    make_entry,
    make_reservation,
    make_table,
    make_zone,
    open_week,
)

pytestmark = HUB_DB

ANA = {"es": f"Ana García · {WHEN['es']}", "en": f"Ana García · {WHEN['en']}"}
LUIS = {"es": f"Luis Pérez · {WHEN['es']}", "en": f"Luis Pérez · {WHEN['en']}"}
BOOKING = {"guest_name": "Marta Ruiz", "guest_phone": "600 222 555", "date": TOMORROW.isoformat(), "time": "21:00", "party_size": 2}


@pytest.fixture
def book():
    """Ana García's reservation and Luis Pérez's place on the waiting list, tomorrow at 21:00; table 5 in the Terrace
    and in the Dining room, table 7 only in the Terrace; and slots for lunch and dinner."""
    open_week()
    terrace, dining = make_zone("Terrace"), make_zone("Dining room")
    make_table("5", zone=terrace)
    make_table("5", zone=dining)
    make_table("7", zone=terrace)
    return {"booking": make_reservation(), "entry": make_entry()}


def found_cases() -> list[tuple[str, dict, dict]]:
    """Each write with what a person says of its records, and what its card says of each (in Spanish, then English)."""
    ana = {"guest": "Ana"}
    return [
        *[(write, ana, {"guest": ANA}) for write in (
            "reservation.reservation.confirm",
            "reservation.reservation.seat",
            "reservation.reservation.complete",
            "reservation.reservation.cancel",
            "reservation.reservation.no_show",
            "reservation.reservation.delete",
        )],
        (
            "reservation.reservation.update",
            {**ana, "table": "5", "zone": "terr"},
            {"guest": ANA, "table": {"es": "5 (Terrace)", "en": "5 (Terrace)"}, "zone": {"es": "Terrace", "en": "Terrace"}},
        ),
        ("reservation.waitlist.update", {"guest": "Luis", "is_contacted": True}, {"guest": LUIS}),
        ("reservation.waitlist.convert", {"guest": "Luis"}, {"guest": LUIS}),
        ("reservation.waitlist.delete", {"guest": "Luis"}, {"guest": LUIS}),
        (
            "reservation.reservation.create",
            {**BOOKING, "table": "7"},
            {"table": {"es": "7 (Terrace)", "en": "7 (Terrace)"}, "zone": {"es": None, "en": None}},
        ),
        (
            "reservation.reservation.create",
            {**BOOKING, "table": "5", "zone": "din"},
            {"table": {"es": "5 (Dining room)", "en": "5 (Dining room)"}, "zone": {"es": "Dining room", "en": "Dining room"}},
        ),
    ]


#: What a person says of each write's records that several of them fit (two Anas, two Luises, table 5), and the refusal
#: the model hears instead of a card.
SEVERAL = [
    *[(write, {"guest": "Ana"}, "reservation.reservation_ambiguous") for write in (
        "reservation.reservation.confirm",
        "reservation.reservation.seat",
        "reservation.reservation.complete",
        "reservation.reservation.cancel",
        "reservation.reservation.no_show",
        "reservation.reservation.delete",
        "reservation.reservation.update",
    )],
    ("reservation.reservation.update", {"guest": "Ana García", "table": "5"}, "table.table_ambiguous"),
    ("reservation.reservation.create", {**BOOKING, "table": "5"}, "table.table_ambiguous"),
    ("reservation.waitlist.update", {"guest": "Luis", "is_contacted": True}, "reservation.entry_ambiguous"),
    ("reservation.waitlist.convert", {"guest": "Luis"}, "reservation.entry_ambiguous"),
    ("reservation.waitlist.delete", {"guest": "Luis"}, "reservation.entry_ambiguous"),
]

#: What a person says of each write's records that none of them fits, and the refusal the model hears.
NONE = [
    ("reservation.reservation.confirm", {"guest": "Marta"}, "reservation.reservation_not_found"),
    ("reservation.reservation.cancel", {"guest": "Marta"}, "reservation.reservation_not_found"),
    ("reservation.reservation.delete", {"guest": "Marta"}, "reservation.reservation_not_found"),
    ("reservation.reservation.update", {"guest": "Ana", "table": "5", "zone": "Bar"}, "table.zone_not_found"),
    ("reservation.reservation.create", {**BOOKING, "table": "9"}, "table.table_not_found"),
    ("reservation.waitlist.convert", {"guest": "Marta"}, "reservation.entry_not_found"),
]


def shown(write: str, arguments: dict, language: str) -> dict:
    card = assistant.cards.card(get(write), arguments, language, ctx_for(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


def test_what_is_said_by_words_is_shown_as_what_the_write_finds(book):
    """«Ana» is «Ana García · 15 oct 2026 · 21:00», as the book names her reservation; «5» of the «terr» is
    «5 (Terrace)», as the floor names it: in Spanish and in English, never the words said."""
    for write, arguments, expected in found_cases():
        for language in ("es", "en"):
            said = shown(write, arguments, language)
            wanted = {name: value[language] for name, value in expected.items()}
            assert {name: said.get(name) for name in wanted} == wanted, (write, language)


@pytest.mark.parametrize(("write", "arguments", "code"), SEVERAL, ids=[f"{w}-{c}" for w, _, c in SEVERAL])
def test_words_several_records_fit_draw_no_card_and_the_model_hears_it(book, write, arguments, code):
    make_reservation(guest_name="Ana Pérez")
    make_entry(guest_name="Luis Gómez", guest_phone="+34600222444")
    plan = turn_as(ctx_for(language="es"), call(write, arguments))
    no_card_but_the_model_hears(plan, code)


@pytest.mark.parametrize(("write", "arguments", "code"), NONE, ids=[f"{w}-{c}" for w, _, c in NONE])
def test_words_no_record_fits_draw_no_card(book, write, arguments, code):
    plan = turn_as(ctx_for(language="es"), call(write, arguments))
    no_card_but_the_model_hears(plan, code)


@pytest.mark.parametrize(
    ("write", "guest", "make"),
    [
        ("reservation.reservation.confirm", "Ana García", make_reservation),
        ("reservation.reservation.cancel", "Ana García", make_reservation),
        ("reservation.waitlist.delete", "Luis Pérez", make_entry),
    ],
)
def test_the_day_said_tells_apart_two_of_the_same_guest(book, write, guest, make):
    """Her reservations (or places on the waiting list) on Thursday and on Friday: «Friday's» is Friday's."""
    make(date=TOMORROW + dt.timedelta(days=1))
    friday = {language: when.replace("15", "16") for language, when in WHEN.items()}
    for language in ("es", "en"):
        said = shown(write, {"guest": guest.split()[0], "day": "2026-10-16"}, language)
        assert said["guest"] == f"{guest} · {friday[language]}", language


def test_with_no_table_said_a_booking_has_its_card(book):
    """Positive control of the table's check: none said, nothing to find, and the card is drawn."""
    plan = turn_as(ctx_for(language="es"), call("reservation.reservation.create", BOOKING))
    assert plan["confirm"]["operation"] == "reservation.reservation.create"


@pytest.mark.parametrize(
    ("write", "arguments", "found"),
    [
        ("reservation.reservation.confirm", {"guest": "Ana"}, ("guest", ANA["es"])),
        ("reservation.reservation.delete", {"guest": "Ana"}, ("guest", ANA["es"])),
        ("reservation.reservation.update", {"guest": "Ana", "table": "7"}, ("table", "7 (Terrace)")),
        ("reservation.reservation.create", {**BOOKING, "table": "7"}, ("table", "7 (Terrace)")),
        ("reservation.waitlist.convert", {"guest": "Luis"}, ("guest", LUIS["es"])),
    ],
)
def test_whoever_may_write_the_book_but_not_see_it_gets_the_card_of_what_the_words_name(book, write, arguments, found):
    """A role of its own with every permission but the ones to see the book: each check asks only for what its write
    asks for, so the card is drawn and names what it found."""
    held = set(ctx_for().permissions) - {"reservation.view_reservation", "reservation.view_waitlistentry"}
    plan = turn_as(ctx_for(language="es", permissions=held), call(write, arguments))
    assert plan["confirm"]["operation"] == write
    assert found in [(field["name"], field["value"]) for field in plan["confirm"]["fields"]]


# ── On the guest's own behalf (a WhatsApp conversation), only her reservation ─────────────────────────────────────────


@pytest.fixture
def theirs():
    """Ana's reservation on her card, and Luis's card."""
    ana, luis = make_customer("Ana García"), make_customer("Luis Pérez")
    return {"ana": str(ana.id), "luis": str(luis.id), "booking": make_reservation(customer_id=ana.id)}


@pytest.mark.parametrize("write", ["reservation.reservation.cancel", "reservation.reservation.update"])
def test_on_her_behalf_the_card_names_her_reservation_and_never_somebody_elses(theirs, write):
    """What «Waiting for your answer» shows of a change a WhatsApp conversation asks for: hers, found; anybody else's,
    only the words, since the write would refuse it."""
    for language in ("es", "en"):
        assert shown(write, {"guest": "Ana", "on_behalf_of": theirs["ana"]}, language)["guest"] == ANA[language]
        assert shown(write, {"guest": "Ana", "on_behalf_of": theirs["luis"]}, language)["guest"] == "Ana"


@pytest.mark.parametrize("write", ["reservation.reservation.cancel", "reservation.reservation.update"])
def test_on_her_behalf_somebody_elses_reservation_draws_no_card(theirs, write):
    plan = turn_as(ctx_for(language="es"), call(write, {"guest": "Ana", "on_behalf_of": theirs["luis"]}))
    no_card_but_the_model_hears(plan, "reservation.customer_mismatch")


# ── The yes holds only for what the card showed ───────────────────────────────────────────────────────────────────────


def test_the_yes_cancels_the_reservation_its_card_showed(book):
    """Positive control: nothing changed between the card and the yes."""
    done = yes_to_its_card(ctx_for(language="es"), "reservation.reservation.cancel", {"guest": "Ana"})
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert Reservation.objects.get(pk=book["booking"].pk).status == Reservation.Status.CANCELLED


def test_the_yes_cancels_nothing_when_the_reservation_moved_before_it(book):
    """«Ana» showed her reservation at 21:00; before the yes somebody moves it to 22:00: the yes cancels nothing, and
    the card it shows now says the new time."""
    moved = Reservation.objects.filter(pk=book["booking"].pk)
    done = yes_to_its_card(
        ctx_for(language="es"), "reservation.reservation.cancel", {"guest": "Ana"},
        meanwhile=lambda: moved.update(time="22:00"),
    )
    assert done["executed"] == []
    assert [(field["name"], field["value"]) for field in done["confirm"]["fields"]][0] == (
        "guest", "Ana García · 15 oct 2026 · 22:00"
    )
    assert moved.get().status == Reservation.Status.PENDING
