"""A write of Appointments that takes an appointment, a professional or a service by the words a person said shows on
its card the one it found, never only those words: «move APT-…-0001 to bea» says the appointment by its customer, day,
hour and professional and «Professional: Bea Ruiz». The card reads each of them as the write will find it, and the write
checks them with that same read before any card: words several fit, or none, draw no card and the model asks which one;
and the yes holds only for what the card showed (hub#3364, APPOINTMENT-F01, F03–F05, F07–F09, F11, F12, F14, F16, F17,
F21, F22, BASE-F97)."""

import pytest
from live.operations import get

from apps.appointment.models.blocked_times import BlockedTime
from apps.schedule.queries.outputs import day_label
from base import assistant
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

from .conftest import (
    HUB_DB,
    MONDAY,
    at,
    ctx_for,
    make_appointment,
    make_block,
    make_member,
    make_series,
    make_service,
    wall,
)

pytestmark = HUB_DB

NUMBER = "APT-TEST-0001"
COLOUR = [{"service": "colo"}]
#: A booking whose professional and services a person says by words, beside what it needs.
WITH_BEA = {"customer": "Lucía", "services": COLOUR, "staff": "bea"}
BOOKING = {**WITH_BEA, "start": wall(MONDAY, "12:00")}
#: The writes on one appointment that take it by its number alone.
BY_ITS_NUMBER = [
    f"appointment.appointment.{action}"
    for action in ("cancel", "charge", "complete", "confirm", "delete", "mark_no_show", "start")
]


@pytest.fixture
def diary(salon):
    """Lucía's cut with Ana on Monday at ten (``NUMBER``), her weekly series, Ana's training that afternoon, two
    professionals whose names hold «car» and a hair mask beside the haircut."""
    make_member("Carlos", "Gil")
    make_member("Carla", "Ruiz")
    make_service("Hair mask")
    make_appointment(salon.lucia, salon.ana, [salon.cut], at(MONDAY, "10:00"), number=NUMBER)
    return {
        "series": str(make_series(salon).id),
        "block": str(make_block(at(MONDAY, "14:00"), at(MONDAY, "15:00"), member=salon.ana, title="Training").id),
    }


def with_whom(diary: dict) -> list[tuple[str, dict]]:
    """Each write that takes a professional, and with the services each one that takes them, said by words."""
    series = {"id": diary["series"], "from_date": MONDAY.isoformat()}
    return [
        ("appointment.appointment.create", BOOKING),
        ("appointment.appointment.bulk_create", {**WITH_BEA, "starts": [wall(MONDAY, "12:00")]}),
        ("appointment.appointment.reschedule", {"number": NUMBER, "staff": "bea", "services": COLOUR}),
        ("appointment.appointment.update", {"number": NUMBER, "staff": "bea", "services": COLOUR}),
        ("appointment.recurring.create", {**WITH_BEA, "start_date": MONDAY.isoformat(), "frequency": "weekly",
                                          "time": "12:00"}),
        ("appointment.recurring.update", {**series, "staff": "bea", "services": COLOUR}),
        ("appointment.blocked_time.create", {"title": "Lunch", "start": wall(MONDAY, "13:00"),
                                             "end": wall(MONDAY, "14:00"), "staff": "bea"}),
        ("appointment.blocked_time.update", {"id": diary["block"], "staff": "bea"}),
    ]


@pytest.fixture
def person(make_user):
    """Who asks the assistant: the business's admin, a person with an account, in Spanish."""
    return ctx_for(language="es", actor=make_user("admin"))


def shown(write: str, arguments: dict, language: str) -> dict:
    card = assistant.cards.card(get(write), arguments, language, ctx_for(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


def the_appointment(language: str) -> str:
    return f"Lucía Pérez · {day_label(MONDAY, language)} · 10:00 · Ana López"


@pytest.mark.parametrize("language", ["es", "en"])
def test_what_is_said_by_words_is_shown_as_what_the_write_finds(diary, language):
    """«bea» is «Bea Ruiz», «colo» is «Colour», and an appointment by its number («apt-test-0001») is its customer, day,
    hour and professional: in Spanish and in English, never the words said."""
    found = {"staff": "Bea Ruiz", "services": [{"service": "Colour"}], "number": the_appointment(language)}
    by_its_number = [(write, {"number": NUMBER.lower()}) for write in BY_ITS_NUMBER]
    for write, arguments in [*by_its_number, *with_whom(diary)]:
        said = shown(write, arguments, language)
        expected = {name: value for name, value in found.items() if name in arguments}
        assert {name: said.get(name) for name in expected} == expected, write


def several(diary: dict) -> list[tuple[str, dict, str]]:
    """What a person says of each write's professional («car»: Carlos and Carla) or services («hair»: the haircut and
    the hair mask) that several fit, and the refusal the model hears instead of a card."""
    cases = []
    for write, arguments in with_whom(diary):
        cases.append((write, {**arguments, "staff": "car"}, "staff.ambiguous_member"))
        if "services" in arguments:
            cases.append((write, {**arguments, "services": [{"service": "hair"}]}, "service.service_ambiguous"))
    return cases


def none_fits(diary: dict) -> list[tuple[str, dict, str]]:
    """What a person says of each write's records that none fits, and the refusal the model hears."""
    gone = {"number": "APT-TEST-9999"}
    return [
        *[(write, gone, "appointment.appointment_not_found") for write in BY_ITS_NUMBER],
        ("appointment.appointment.reschedule", {**gone, "staff": "bea"}, "appointment.appointment_not_found"),
        ("appointment.appointment.update", {**gone, "notes": "x"}, "appointment.appointment_not_found"),
        ("appointment.appointment.create", {**BOOKING, "staff": "Diego"}, "not_found"),
        ("appointment.blocked_time.update", {"id": diary["block"], "staff": "Diego"}, "not_found"),
        ("appointment.appointment.create", {**BOOKING, "services": [{"service": "Pedicure"}]}, "service.service_not_found"),
        ("appointment.recurring.update", {"id": diary["series"], "from_date": MONDAY.isoformat(),
                                          "services": [{"service": "Pedicure"}]}, "service.service_not_found"),
    ]


def test_words_several_records_fit_draw_no_card_and_the_model_hears_it(diary, person):
    for write, arguments, code in several(diary):
        plan = turn_as(person, call(write, arguments))
        no_card_but_the_model_hears(plan, code)


def test_words_no_record_fits_draw_no_card(diary, person):
    for write, arguments, code in none_fits(diary):
        plan = turn_as(person, call(write, arguments))
        no_card_but_the_model_hears(plan, code)


def test_with_nobody_and_no_service_said_a_change_draws_its_card(diary, person):
    """Positive control of the professional's and the services' check: a block of the whole business and a change of
    the notes name neither, nothing to find, and the card is drawn."""
    block = {"title": "Inventory", "start": wall(MONDAY, "18:00"), "end": wall(MONDAY, "19:00")}
    for write, arguments in [("appointment.blocked_time.create", block),
                             ("appointment.appointment.update", {"number": NUMBER, "notes": "Bring the reference"})]:
        plan = turn_as(person, call(write, arguments))
        assert plan["confirm"]["operation"] == write, plan["executed"]


def test_the_yes_blocks_nothing_when_another_professional_fits_the_words_better_before_it(diary, person):
    """«Ana Ló» showed «Ana López»; before the yes somebody adds Ana Ló to the team (the same name wins over one that
    holds it): the yes blocks nobody's time, and the card it shows now names the new one."""
    arguments = {"title": "Lunch", "start": wall(MONDAY, "13:00"), "end": wall(MONDAY, "14:00"), "staff": "Ana Ló"}
    done = yes_to_its_card(
        person, "appointment.blocked_time.create", arguments, meanwhile=lambda: make_member("Ana", "Ló")
    )
    assert done["executed"] == []
    assert {field["name"]: field["value"] for field in done["confirm"]["fields"]}["staff"] == "Ana Ló"
    assert not BlockedTime.objects.filter(title="Lunch").exists()


def test_the_yes_blocks_the_time_of_the_professional_its_card_showed(diary, salon, person):
    """Positive control: nothing changed between the card and the yes."""
    arguments = {"title": "Lunch", "start": wall(MONDAY, "13:00"), "end": wall(MONDAY, "14:00"), "staff": "Bea"}
    done = yes_to_its_card(person, "appointment.blocked_time.create", arguments)
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert BlockedTime.objects.get(title="Lunch").staff_id == salon.bea.id
