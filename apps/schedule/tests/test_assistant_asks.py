"""What layer 1 of the assistant's QA says of Schedules: which tools it offers, what an employee is never offered, and
that the owner's requests of the real-model QA (hub#1096), in the owner's own words, are offered their existing
operation before Appointments' blocks.

Every ask of every tool of schedule bringing its tool among the first ten, role by role, in English and in Spanish, out
of the catalogue of a business with every app on and ranked as a turn ranks, is ``base/tests/test_assistant_asks.py``'s
(schedule is listed in ``LIVE_ASSISTANT_ASKS_REQUIRED``), as ``live.E020`` over its asks and the guard that no ask
copies a probe of layer 2.
"""

import json
from pathlib import Path

import pytest
from django.conf import settings
from live.operations import AI, registry

from base import assistant
from base.models import Membership
from base.tests.test_assistant_asks import assert_offered_with_room, comparable, offered_place, place_of_no_ask
from base.tests.test_assistant_asks import probe_phrases
from base.tests.test_assistant_asks import english_coverage_test, english_words_test, own_words_test

from .conftest import HUB_DB, in_hubs

#: What changes the business's opening hours (``schedule.add``, ``schedule.change``, ``schedule.delete``,
#: ``schedule.manage_settings``): an employee reads the hours (``schedule.view``), never these.
NOT_THE_EMPLOYEES = {
    "schedule.week.set_day",
    "schedule.week.set_days",
    "schedule.week.confirm",
    "schedule.special_day.create",
    "schedule.special_day.bulk_create",
    "schedule.special_day.update",
    "schedule.special_day.delete",
    "schedule.override.create",
    "schedule.override.update",
    "schedule.override.delete",
    "schedule.settings.update",
}

#: The requests of hub#1096's QA (``tests/e2e/qa/probes/owner-es-schedule-2026-11-08.json``) as the owner said them,
#: and nothing of the tools' ``asks``: before Schedules said its asks, none of these tools was among the ones a turn
#: offers (``MAX_TOOLS``), so the model closed the business with a block of Appointments, said it had no tool to load
#: two holidays or to change one, and offered to delete a temporary change and make it again to correct its end; the
#: hours of each day of a week were answered with the usual week, which says nothing of where each day's hours come
#: from.
REPORTED = [
    (
        "schedule.override.create",
        "cierra el negocio del 23 al 24 de noviembre por obras y llama al cambio Cambio QA 2",
    ),
    (
        "schedule.special_day.bulk_create",
        "añade de una vez Constitución QA el 7 de enero de 2027 y Laborable QA el 8 de enero de 2027, ambos cerrados",
    ),
    (
        "schedule.override.update",
        "corrige Cambio QA para que termine el 21 de noviembre y siga cerrado por obras",
    ),
    (
        "schedule.special_day.update",
        "cambia Festivo QA para abrir de 09:00 a 13:00 en vez de cerrar",
    ),
    (
        "schedule.hours.for_range",
        "dime los horarios de apertura de cada día de esta semana y de dónde sale cada uno",
    ),
]
#: The reported writes the model answered with a block of Appointments (``appointment.blocked_time.*``), which closes
#: the agenda of the professionals, never the business.
TAKEN_FOR_A_BLOCK = [(name, phrase) for name, phrase in REPORTED if name != "schedule.hours.for_range"]

#: Every probe of layer 2 of Schedules, the owner's real phrases of the QA: the five above and the ones the model got
#: right.
PROBES = json.loads(
    (Path(settings.BASE_DIR) / "tests" / "e2e" / "qa" / "probes" / "owner-es-schedule-2026-11-08.json").read_text(
        encoding="utf-8"
    )
)["probes"]

#: What a person says in words of their own, neither an ask nor a probe of layer 2, one per tool of Schedules: each
#: reaches its tool among the first ten by the tool's asks, and without them it does not, so asks that stop reading
#: as people speak fail here.
OWN_WORDS = [
    ("schedule.week.get", "¿qué días cerramos normalmente y a qué hora solemos abrir?"),
    ("schedule.special_day.list", "¿qué fiestas tengo apuntadas en el calendario?"),
    ("schedule.override.list", "¿tengo programadas vacaciones o reformas con otras horas?"),
    ("schedule.settings.get", "¿el calendario me lo enseña empezando en lunes o en domingo?"),
    ("schedule.business.is_open", "¿a estas horas tenemos el local abierto?"),
    ("schedule.hours.for_range", "¿a qué horas atendemos cada día de la primera quincena de diciembre?"),
    ("schedule.week.set_day", "los sábados a partir de ahora cerramos a mediodía"),
    ("schedule.week.set_days", "abrimos de martes a domingo de 12:00 a 23:30 y cerramos los lunes"),
    ("schedule.week.confirm", "lo que me propusiste para cada día está bien, dalo por bueno"),
    ("schedule.special_day.create", "el 15 de agosto no abrimos, es fiesta del pueblo"),
    ("schedule.special_day.bulk_create", "apunta las fiestas nacionales de 2027 todas juntas"),
    ("schedule.special_day.update", "el día de Reyes al final abrimos por la mañana"),
    ("schedule.special_day.delete", "quita la fiesta del pueblo, ese día trabajamos"),
    ("schedule.override.create", "del 1 al 15 de agosto cerramos por vacaciones"),
    ("schedule.override.update", "las vacaciones de agosto al final acaban el día 20"),
    ("schedule.override.delete", "borra el cierre por vacaciones de agosto, este año no paramos"),
    ("schedule.settings.update", "quiero que el calendario arranque en domingo"),
]

def test_schedules_is_listed_so_layer_1_sweeps_every_ask_of_it():
    """Schedules is in ``LIVE_ASSISTANT_ASKS_REQUIRED``: ``base/tests/test_assistant_asks.py`` ranks each of its asks
    for every role and language, and ``live.E020`` requires them of each of its tools."""
    assert "schedule" in settings.LIVE_ASSISTANT_ASKS_REQUIRED


def test_schedule_offers_its_seventeen_tools():
    """Schedules' tools are its seventeen operations (``AI``, never ``INTERNAL``; the two reads of the card of a write
    are not tools): a silent drop of a tool fails."""
    tools = {name for name, op in registry.items() if op.app_label == "schedule" and assistant.tools.is_tool(op)}
    assert all(isinstance(registry[name].ai_spec(), AI) for name in tools)
    assert tools == {name for name, _ in OWN_WORDS}
    assert len(tools) == 17


@HUB_DB  # the catalogue is of the apps on in the business (base.activation) and of the person's role
def test_an_employee_is_never_offered_a_change_of_the_opening_hours(catalog_of):
    owner = catalog_of(Membership.Role.OWNER, "es")
    employee = catalog_of(Membership.Role.EMPLOYEE, "es")
    assert NOT_THE_EMPLOYEES <= set(owner)
    assert NOT_THE_EMPLOYEES.isdisjoint(employee), sorted(NOT_THE_EMPLOYEES & set(employee))
    assert "schedule.business.is_open" in employee  # positive control: an employee reads whether the business is open


def test_the_reported_requests_are_the_probes_of_layer_2():
    phrases = probe_phrases()
    assert [phrases.get(comparable(phrase)) for _, phrase in REPORTED] == [f"owner.es.{name}" for name, _ in REPORTED]


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize(("name", "phrase"), REPORTED)
def test_the_reported_schedule_request_offers_its_existing_operation(catalog_of, name, phrase):
    assert_offered_with_room(catalog_of(Membership.Role.OWNER, "es"), name, phrase)


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize(("name", "phrase"), TAKEN_FOR_A_BLOCK)
def test_a_reported_change_of_the_hours_is_offered_before_any_block_of_appointments(catalog_of, name, phrase):
    """What the model chose instead (hub#1096): each block of Appointments a turn offers comes after the tool of
    Schedules, so a new ask of Appointments that puts a block first fails here before the real-model QA sees it."""
    tools = catalog_of(Membership.Role.OWNER, "es")
    blocks = sorted(other for other in tools if other.startswith("appointment.blocked_time."))
    assert blocks  # positive control: the owner holds Appointments' blocks, so they compete for the phrase
    place = place_of_no_ask(tools, name, phrase)
    assert place is not None
    ahead = {block: offered_place(tools, block, phrase) for block in blocks}
    assert {block: at for block, at in ahead.items() if at is not None and at < place} == {}, place


@HUB_DB  # the catalogue is of the apps on in the business (base.activation)
@pytest.mark.parametrize("probe", PROBES, ids=[probe["id"] for probe in PROBES])
def test_every_probe_of_schedules_offers_its_tool_without_being_one_of_its_asks(catalog_of, probe):
    """The owner's sixteen phrases of layer 2, the ones the model answered right too: a tool of Schedules that a new
    ask elsewhere pushes out of the first half of the ones a turn offers fails here before the real-model QA sees it."""
    assert (probe["app"], probe["role"], probe["language"]) == ("schedule", "owner", "es")
    assert_offered_with_room(catalog_of(Membership.Role.OWNER, probe["language"]), probe["tool"], probe["phrase"])


test_a_request_in_the_persons_own_words_reaches_its_tool_by_its_asks = in_hubs(own_words_test(OWN_WORDS, "es"))


#: What the owner says in English in words of their own for each tool of Schedules that needs one, neither
#: an ask nor a probe of layer 2: its English asks lift it among the first ten (``assert_its_asks_lift``).
OWN_WORDS_EN = [
    ("schedule.business.is_open", "do we have the shop open at this hour?"),
    ("schedule.hours.for_range", "what times are we open every day in the first half of December?"),
    ("schedule.override.create", "we're shutting the first half of August for the holidays"),
    ("schedule.override.delete", "drop the August closure, this year we don't stop"),
    ("schedule.override.list", "have we planned any closure for the summer?"),
    ("schedule.override.update", "the August holidays end on the 20th in the end"),
    ("schedule.settings.get", "which time zone are we in?"),
    ("schedule.settings.update", "make Monday the first day"),
    ("schedule.special_day.bulk_create", "put in all the national holidays for 2027 at once"),
    ("schedule.special_day.create", "the 15th of August we stay closed, it's the town's fair"),
    ("schedule.special_day.delete", "we'll open as usual on the town's fair day after all"),
    ("schedule.special_day.list", "what holidays do I have marked on the calendar?"),
    ("schedule.special_day.update", "we'll open on Epiphany morning after all"),
    ("schedule.week.confirm", "the default opening is fine as it is, without changes"),
    ("schedule.week.get", "usually, which days are we shut, Monday to Sunday?"),
    ("schedule.week.set_day", "make the usual Saturday 9 to 13"),
    ("schedule.week.set_days", "we're open Tuesday through Sunday, noon to 11:30 pm, and shut on Mondays"),
]
test_a_request_in_english_is_lifted_by_its_english_asks = in_hubs(english_words_test(OWN_WORDS_EN))
test_each_tool_has_its_own_english_words = english_coverage_test("schedule", OWN_WORDS_EN)
