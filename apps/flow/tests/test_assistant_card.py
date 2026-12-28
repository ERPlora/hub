"""The assistant's card for an automation, a draft (``flow.draft.propose``) or a new one (``flow.flow.create``): its
name, when it starts and each step, in the words the Automations list and editor say them (FLOW-F17, BASE-F97).

«Quiero que cada vez que cierre la caja me quede apuntado repasar el cierre» drew «Proponer en Automatizaciones: Repasar
el cierre de caja · event · cash_register.session.closed · s1 · command · task.task.create · … · medium · 3 elementos»:
the owner could not tell what they were saying yes to (hub#2300). The expected words are read from the screens'
catalogues, as the editor reads them."""

import json
import re
from pathlib import Path

import pytest
from django.apps import apps
from django.utils import translation
from live.operations import get

from apps.flow import phrasing
from base import assistant

from .conftest import HUB_DB, ctx_for, make_draft, make_flow, run
from .internal_codes import internal_codes_in

pytestmark = HUB_DB

LOCALE = Path(apps.get_app_config("flow").path) / "frontend" / "locale"
WORDS = {language: json.loads((LOCALE / f"{language}.json").read_text())["flow"] for language in ("en", "es")}

CLOSED = {"kind": "event", "event": "cash_register.session.closed"}
TASK = {
    "id": "s1",
    "kind": "command",
    "operation": "task.task.create",
    "params": {"title": "Repasar el cierre de caja", "priority": "medium"},
}
REVIEW = {"name": "Repasar el cierre de caja", "definition": {"trigger": CLOSED, "steps": [TASK]}, "notes": []}
#: What the owner must never read on the card: the event's, the action's, the step's and the list's codes.
CODES = ("cash_register.session.closed", "task.task.create", '"s1"', '"command"', '"event"', '"medium"')


def drawn(write: str, arguments: dict, language: str) -> list[dict]:
    return assistant.cards.card(get(write), arguments, language, ctx_for("hub_owner", language=language))["fields"]


def its_line(fields: list[dict]) -> list[tuple[str, object]]:
    """What a normal card's one line shows (``cardLine`` of @erplora/ui): every datum that is not empty."""
    return [(field["name"], field["value"]) for field in fields if field["kind"] != "empty"]


def when(language: str, key: str, **values) -> str:
    """The sentence of ``key`` (a weekly one by its day, «week.6»), its slots filled with ``values``."""
    name, _, day = key.partition(".")
    text = WORDS[language]["trigger"]["describe"][name]
    text = text[int(day)] if day else text
    for name, value in values.items():
        text = text.replace("{" + name + "}", str(value))
    return text


def event(language: str, name: str) -> str:
    return when(language, "event", event=WORDS[language]["events"][name.replace(".", "__")])


def action(language: str, name: str) -> str:
    return WORDS[language]["actions"][name.replace(".", "__")]


@pytest.mark.parametrize("language", ["es", "en"])
def test_the_card_of_a_draft_says_its_name_when_it_starts_and_its_steps(language):
    fields = drawn("flow.draft.propose", REVIEW, language)
    assert its_line(fields) == [
        ("name", "Repasar el cierre de caja"),
        ("when", event(language, "cash_register.session.closed")),
        ("steps", [action(language, "task.task.create")]),
    ]
    shown = json.dumps(fields, ensure_ascii=False)
    assert [code for code in CODES if code in shown] == []


@pytest.mark.parametrize(
    ("trigger", "key", "values", "clock"),
    [
        ({"kind": "schedule", "every": "day", "time": "10:00"}, "day", {}, {"es": "10:00", "en": "10:00 AM"}),
        ({"kind": "schedule", "every": "week", "weekday": 6, "time": "18:00"}, "week.6", {}, {"es": "18:00", "en": "6:00 PM"}),
        ({"kind": "schedule", "every": "month", "day": 1, "time": "09:30"}, "month", {"day": 1}, {"es": "9:30", "en": "9:30 AM"}),
    ],
)
def test_a_draft_on_a_schedule_says_it_as_the_list_does(trigger, key, values, clock):
    """The case of the birthdays: «Revisar cumpleaños de clientes cada mañana · schedule · day · 10:00 · crear_tarea…»,
    its time on the clock of the language, as the screens write it."""
    arguments = {**REVIEW, "definition": {"trigger": trigger, "steps": [TASK]}}
    for language in ("es", "en"):
        said = dict(its_line(drawn("flow.draft.propose", arguments, language)))["when"]
        assert re.sub(r"\s", " ", said) == when(language, key, **values, time=clock[language])


@pytest.mark.parametrize(("weekday", "said"), [(5, "Todos los sábados a las 9:00"), (6, "Todos los domingos a las 9:00")])
def test_a_weekly_draft_names_its_day_as_spanish_says_it_every_week(weekday, said):
    trigger = {"kind": "schedule", "every": "week", "weekday": weekday, "time": "09:00"}
    arguments = {**REVIEW, "definition": {"trigger": trigger, "steps": [TASK]}}
    assert dict(its_line(drawn("flow.draft.propose", arguments, "es")))["when"] == said


def test_a_draft_with_no_trigger_starts_only_by_hand():
    arguments = {**REVIEW, "definition": {"steps": [TASK]}}
    assert dict(its_line(drawn("flow.draft.propose", arguments, "es")))["when"] == when("es", "manual")


def test_each_kind_of_step_a_draft_takes_is_said_as_the_editor_says_it():
    """A condition by its data and comparison, a wait by how long, an action by its words."""
    steps = [
        {"id": "big", "kind": "condition", "when": {"input.difference": {"neq": 0}}},
        {"id": "pause", "kind": "delay", "seconds": 3600},
        TASK,
    ]
    arguments = {**REVIEW, "definition": {"trigger": CLOSED, "steps": steps}}
    words = WORDS["es"]
    said = dict(its_line(drawn("flow.draft.propose", arguments, "es")))["steps"]
    assert said == [
        f"{words['fields']['difference']} {words['steps']['operators']['neq']} 0",
        words["steps"]["wait"].replace("{amount}", "1").replace("{unit}", words["steps"]["units"]["hours"]["one"]),
        action("es", "task.task.create"),
    ]


def test_the_card_of_a_new_automation_says_when_it_starts_and_its_steps():
    """The issue's comment: «Crear en Automatizaciones: Sumar puntos de fidelización al cobrar · event ·
    sale.sale.completed · 2 elementos»."""
    arguments = {
        "name": "Avisar de las ventas grandes",
        "trigger": {"kind": "event", "event": "sale.sale.completed"},
        "steps": [
            {"id": "big", "kind": "condition", "when": {"input.total": {"gte": 10000}}},
            {**TASK, "id": "task"},
        ],
    }
    for language in ("es", "en"):
        fields = drawn("flow.flow.create", arguments, language)
        words = WORDS[language]
        assert its_line(fields) == [
            ("name", "Avisar de las ventas grandes"),
            ("when", event(language, "sale.sale.completed")),
            (
                "steps",
                [f"{words['fields']['total']} {words['steps']['operators']['gte']} 10000", action(language, "task.task.create")],
            ),
        ]
        shown = json.dumps(fields, ensure_ascii=False)
        assert "sale.sale.completed" not in shown and "task.task.create" not in shown


@pytest.mark.parametrize("language", ["es", "en"])
def test_a_new_automation_with_nothing_said_goes_by_the_name_it_will_have(language):
    assert its_line(drawn("flow.flow.create", {}, language)) == [("name", WORDS[language]["unnamed"])]
    started = its_line(drawn("flow.flow.create", {"trigger": CLOSED}, language))
    assert [name for name, _ in started] == ["when"]
    assert [name for name, _ in its_line(drawn("flow.flow.create", {"steps": [TASK]}, language))] == ["steps"]
    from_draft = drawn("flow.flow.create", {"draft_id": str(make_draft("Repasar el cierre").pk)}, language)
    assert its_line(from_draft) == [("draft_id", "Repasar el cierre")]


@pytest.mark.parametrize("language", ["es", "en"])
def test_changing_when_an_automation_starts_says_it_as_the_list_does(language):
    """Changing the hour of the birthdays drew «Cambiar en Automatizaciones: Felicitar clientes que cumplen años ·
    Arranca con: schedule · day · 10:00»: which automation first, then when it will start, in the list's words."""
    flow = make_flow("Felicitar clientes que cumplen años")
    trigger = {"kind": "schedule", "every": "day", "time": "10:00"}
    fields = drawn("flow.flow.update", {"id": str(flow.id), "trigger": trigger}, language)
    clock = {"es": "10:00", "en": "10:00 AM"}[language]
    shown = [(name, re.sub(r"\s", " ", value) if isinstance(value, str) else value) for name, value in its_line(fields)]
    assert shown == [("id", "Felicitar clientes que cumplen años"), ("when", when(language, "day", time=clock))]
    started = next(field for field in fields if field["name"] == "when")
    assert started["label"] == {"es": "Arranca con", "en": "Starts with"}[language]


@pytest.mark.parametrize("language", ["es", "en"])
def test_changing_the_steps_of_an_automation_says_each_step_as_the_editor_does(language):
    """Changing the steps drew «Cambiar en Automatizaciones: … · Pasos: 2 elementos», four times in three conversations:
    the owner could not see which step was added or taken out."""
    flow = make_flow("Avisar de las ventas grandes")
    steps = [{"id": "big", "kind": "condition", "when": {"input.total": {"gte": 10000}}}, {**TASK, "id": "task"}]
    fields = drawn("flow.flow.update", {"id": str(flow.id), "steps": steps}, language)
    words = WORDS[language]
    said = [f"{words['fields']['total']} {words['steps']['operators']['gte']} 10000", action(language, "task.task.create")]
    assert its_line(fields) == [("id", "Avisar de las ventas grandes"), ("steps", said)]
    assert next(field for field in fields if field["name"] == "steps").get("named") is True


@pytest.mark.parametrize("sent", [{}, {"trigger": None}], ids=["left out", "empty"])
def test_changing_only_the_name_of_an_automation_says_nothing_of_when_it_starts(sent):
    flow = make_flow("Welcome")
    fields = drawn("flow.flow.update", {"id": str(flow.id), "name": "Bienvenida", **sent}, "es")
    assert its_line(fields) == [("id", "Welcome"), ("name", "Bienvenida")]


def test_a_draft_that_runs_once_says_its_moment_at_the_businesss_hour():
    arguments = {**REVIEW, "definition": {"trigger": {"kind": "at", "at": "2026-12-01T09:00:00+00:00"}, "steps": [TASK]}}
    said = dict(its_line(drawn("flow.draft.propose", arguments, "es")))["when"]
    assert said.startswith(when("es", "at", date="")) and "1 dic 2026" in said and "09:00:00" not in said


def said_on(fields: list[dict]) -> str:
    """What the owner reads on the card: each field's label and value."""
    def texts(value: object) -> list[str]:
        if isinstance(value, list):
            return [text for item in value for text in texts(item)]
        return [str(value)] if value not in (None, "") else []

    return " · ".join(text for field in fields for text in [*texts(field.get("label")), *texts(field.get("value"))])


@pytest.mark.parametrize("language", ["es", "en"])
def test_no_kind_of_step_shows_an_internal_code_on_the_card(language):
    """Every kind of step, with ids that would show if a step were named by its id (hub#2629): a draft takes the
    conditions, waits and actions, a new automation every kind."""
    steps = [
        {"id": "s1", "kind": "condition", "when": {"input.difference": {"neq": 0}}},
        {"id": "s2", "kind": "delay", "seconds": 3600},
        {**TASK, "id": "s3"},
        {"id": "s4", "kind": "query", "operation": "customer.customer.list", "params": {}, "result": "count"},
        {"id": "s5", "kind": "http", "method": "POST", "url": "https://api.example.com/x", "headers": {}, "body": "", "timeout": 10},
        {"id": "s6", "kind": "ask", "title": "¿Seguro?", "details": "", "role": "manager", "hours": 24, "on_no": "stop", "on_timeout": "no"},
        {"id": "s7", "kind": "assistant", "prompt": "Resume el día", "tools": [], "mode": "ask", "max_rounds": 6},
    ]
    proposed = {**REVIEW, "definition": {"trigger": CLOSED, "steps": steps[:3]}}
    created = {"name": "Repasar el cierre de caja", "trigger": CLOSED, "steps": steps}
    for write, arguments, said in (("flow.draft.propose", proposed, 3), ("flow.flow.create", created, 7)):
        fields = drawn(write, arguments, language)
        assert len(dict(its_line(fields))["steps"]) == said, write
        shown = said_on(fields)
        assert internal_codes_in(shown) == [], write
        assert [code for code in CODES if code.strip('"') in shown.split(" · ")] == [], write
    assert "api.example.com" in shown


RECEIVED = {"kind": "event", "event": "whatsapp_inbox.message.received"}
FROM_THE_CUSTOMER = {"id": "c1", "kind": "condition", "when": {"input.direction": {"eq": "inbound"}}}
SAID = {"es": "Dirección igual a Del cliente", "en": "Direction equal to From the customer"}


@pytest.mark.parametrize("language", ["es", "en"])
def test_a_condition_on_a_listed_datum_of_the_event_says_its_value_in_words(language):
    """hub#3340: the values an app lists for what its event brings, as the editor's rows say them, on the three cards."""
    steps = [FROM_THE_CUSTOMER, TASK]
    saved = make_flow("Contestar", trigger_event=RECEIVED["event"])
    cards = {
        "flow.draft.propose": {**REVIEW, "definition": {"trigger": RECEIVED, "steps": steps}},
        "flow.flow.create": {"name": "Contestar", "trigger": RECEIVED, "steps": steps},
        "flow.flow.update": {"id": str(saved.id), "steps": steps},
    }
    said = {write: dict(its_line(drawn(write, arguments, language)))["steps"][0] for write, arguments in cards.items()}
    assert said == dict.fromkeys(cards, SAID[language])


def test_a_doubt_of_a_draft_names_its_data_as_the_screens_do_on_the_card_and_in_the_draft():
    """«No he podido comprobar … input.difference» reached the owner with the internal name of the datum."""
    read = {"id": "s2", "kind": "condition", "when": {"steps.s1.id": {"exists": True}}}
    arguments = {
        **REVIEW,
        "definition": {"trigger": CLOSED, "steps": [TASK, read]},
        "notes": ["No sé si `input.difference` llega siempre, ni {{input.number}}, ni steps.s1.id.", "Puse prioridad media."],
    }
    words = WORDS["es"]
    said = [
        f"No sé si «{words['fields']['difference']}» llega siempre, ni «{words['fields']['number']}», "
        f"ni «1. {action('es', 'task.task.create')} › {words['fields']['id']}».",
        "Puse prioridad media.",
    ]
    assert dict(its_line(drawn("flow.draft.propose", arguments, "es")))["notes"] == said
    with translation.override("es"):
        assert run("flow.draft.propose", arguments, ctx_for(language="es")).notes == said


@pytest.mark.parametrize("language", ("es", "en"))
@pytest.mark.parametrize(
    ("note", "said"),
    (
        ("Filtro `input.difference != 0`.", "Filtro `{datum} != 0`."),
        ('Título: "Caja input.difference".', 'Título: "Caja {datum}".'),
        ("«input.difference» o “input.difference”", "{datum} o {datum}"),
        ("Escribe a ana@input.es o mira www.input.com/input.html", None),
        ("Sigue los steps.Luego guarda", None),
    ),
)
def test_a_doubt_keeps_its_own_marks_and_the_texts_that_only_look_like_a_datum(note, said, language):
    words = phrasing.Phrasing(language)
    datum = words.words["quoted"].replace("{text}", words.words["fields"]["difference"])
    assert phrasing.data_in_words(note, words) == (said or note).replace("{datum}", datum)
