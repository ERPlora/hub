"""What Automations answers reaches the assistant's model by the words its screens say, never by the code: what an action
of the catalogue adds as a step, each step of «Try it» and what it would do there, the data an «Ask the assistant» step
fixes, the data of the change a question asks about, and who a question is asked of and what a no or a silence does."""

import json
from types import SimpleNamespace

import pytest
from live.operations import get

from base.assistant.screen_words import given_as_codes
from base.tests.screen_read import read_as

STEP_KINDS = {
    "command": "Hacer algo",
    "query": "Consultar algo",
    "condition": "Solo sigue si…",
    "delay": "Esperar",
    "http": "Llamar a otro sistema",
    "ask": "Preguntar antes a alguien",
    "assistant": "Pedírselo al asistente",
}
OUTCOMES = {
    "high_risk": "Necesita a una persona delante: una automatización no puede hacerlo",
    "would_run": "Lo haría",
    "stops_here": "Se pararía aquí, y eso es la automatización funcionando",
    "cannot_tell": "Esto no se puede comprobar aquí: depende de un paso que no ha corrido",
    "waits": "Esperaría",
    "refused": "Se lo rechazarían",
    "not_allowed": "Se lo rechazarían: todavía no se lo has permitido",
    "unavailable": "No está disponible en este negocio",
    "not_reached": "No llegaría aquí",
    "skipped": "Se saltaría: no se cumple su «Solo si…»",
    "would_call": "Llamaría a otro sistema con esto",
    "would_ask": "Preguntaría y esperaría la respuesta",
    "would_ask_assistant": "Se lo pediría al asistente",
}
FIELD_KINDS = {
    "text": "Texto",
    "money": "Importe",
    "bool": "Sí o no",
    "list": "Lista",
    "object": "Objeto",
    "empty": "Vacío",
}
QUESTION_READS = ["flow.question.get", "flow.question.list"]


def test_an_action_of_the_catalogue_reaches_the_model_by_the_step_the_editor_adds_for_it():
    actions = {"actions": [{"kind": "command"}, {"kind": "query"}]}
    assert read_as("flow.catalog.read", actions, "es") == {"actions": [{"kind": "Hacer algo"}, {"kind": "Consultar algo"}]}
    assert read_as("flow.catalog.read", actions, "en") == {"actions": [{"kind": "Do something"}, {"kind": "Look something up"}]}


def test_each_step_of_a_trial_reaches_the_model_by_the_step_the_editor_adds():
    steps = {"steps": [{"kind": kind} for kind in STEP_KINDS]}
    assert read_as("flow.flow.test", steps, "es") == {"steps": [{"kind": name} for name in STEP_KINDS.values()]}


def test_what_each_step_of_a_trial_would_do_reaches_the_model_as_try_it_says_it():
    steps = {"steps": [{"outcome": outcome} for outcome in OUTCOMES]}
    assert read_as("flow.flow.test", steps, "es") == {"steps": [{"outcome": name} for name in OUTCOMES.values()]}
    assert read_as("flow.flow.test", {"steps": [{"outcome": "would_run"}]}, "en") == {"steps": [{"outcome": "Would do it"}]}


def test_the_data_an_ask_the_assistant_step_fixes_reach_the_model_by_how_they_would_be_in_the_trial():
    pinned = [
        {"state": "filled", "said": {"kind": "money"}},
        {"state": "empty", "said": None},
        {"state": "unknown", "said": None},
    ]
    told = read_as("flow.flow.test", {"steps": [{"pinned": pinned}]}, "es")
    assert told == {
        "steps": [
            {
                "pinned": [
                    {"state": "Con valor", "said": {"kind": "Importe"}},
                    {"state": "Vacío", "said": None},
                    {"state": "Sale de un paso anterior que no ha corrido", "said": None},
                ]
            }
        ]
    }


def test_the_data_of_the_change_a_question_asks_about_reach_the_model_without_the_code_of_their_kind():
    fields = {"fields": [{"kind": kind} for kind in FIELD_KINDS]}
    assert read_as("flow.question.get", fields, "es") == {"fields": [{"kind": name} for name in FIELD_KINDS.values()]}
    rows = {"rows": [fields]}
    assert read_as("flow.question.list", rows, "es") == {"rows": [{"fields": [{"kind": name} for name in FIELD_KINDS.values()]}]}


@pytest.mark.parametrize("operation", QUESTION_READS)
def test_who_a_question_is_asked_of_and_what_a_no_or_a_silence_does_reach_the_model_as_the_editor_says_them(operation):
    asked = {"role": "manager", "on_no": "continue", "on_timeout": "no"}
    said = {"role": "Los responsables", "on_no": "Seguir con los pasos siguientes", "on_timeout": "Contarlo como un no"}
    if operation == "flow.question.list":
        asked, said = {"rows": [asked]}, {"rows": [said]}
    assert read_as(operation, asked, "es") == said


def test_a_question_asked_of_whoever_runs_the_business_says_no_code_and_a_stop_is_named():
    told = read_as("flow.question.get", {"role": "", "on_no": "stop", "on_timeout": "stop"}, "en")
    assert told == {"role": "", "on_no": "Stop the automation here", "on_timeout": "Stop the automation here"}
    assert read_as("flow.question.get", {"role": "employee"}, "es") == {"role": "Los empleados"}


@pytest.mark.parametrize("operation", ["flow.flow.create", "flow.flow.update"])
def test_a_step_written_with_the_names_the_model_read_is_taken_with_their_codes(operation):
    ask = {"id": "s8", "kind": "Preguntar antes a alguien", "title": "Shall I?"}
    said = [{"id": f"s{at}", "kind": name} for at, name in enumerate(STEP_KINDS.values())] + [
        {**ask, "role": "Los responsables", "on_no": "Seguir con los pasos siguientes", "on_timeout": "Contarlo como un no"},
        {**ask, "role": "los empleados", "on_no": "Parar la automatización aquí", "on_timeout": "Parar la automatización aquí"},
        {**ask, "kind": "ask", "role": "", "on_no": "stop", "on_timeout": "Seguir con los pasos siguientes"},
    ]
    taken = [{"id": f"s{at}", "kind": code} for at, code in enumerate(STEP_KINDS)] + [
        {**ask, "kind": "ask", "role": "manager", "on_no": "continue", "on_timeout": "no"},
        {**ask, "kind": "ask", "role": "employee", "on_no": "stop", "on_timeout": "stop"},
        {**ask, "kind": "ask", "role": "", "on_no": "stop", "on_timeout": "continue"},
    ]
    given = given_as_codes(SimpleNamespace(language="es"), get(operation), json.dumps({"steps": said}))
    assert json.loads(given)["steps"] == taken


def test_the_automation_to_try_written_with_the_names_the_model_read_is_tried_with_their_codes():
    """«Try it» takes the automation as JSON text: the names written inside are taken as their codes, as when it is
    saved, and the text keeps everything else."""
    ask = {"id": "s2", "kind": "Preguntar antes a alguien", "title": "Shall I?", "role": "Los responsables", "on_no": "Seguir con los pasos siguientes"}
    document = {"trigger": {"kind": "manual"}, "steps": [{"id": "s1", "kind": "Hacer algo"}, ask]}
    given = given_as_codes(SimpleNamespace(language="es"), get("flow.flow.test"), json.dumps({"id": None, "document": json.dumps(document)}))
    tried = json.loads(json.loads(given)["document"])
    assert tried == {
        "trigger": {"kind": "manual"},
        "steps": [{"id": "s1", "kind": "command"}, {**ask, "kind": "ask", "role": "manager", "on_no": "continue"}],
    }


def test_an_automation_to_try_that_is_no_json_or_has_no_name_to_take_is_given_as_it_came():
    for text in ("{not json", json.dumps({"trigger": {"kind": "manual"}, "steps": [{"id": "s1", "kind": "command"}]})):
        arguments = json.dumps({"document": text})
        assert given_as_codes(SimpleNamespace(language="es"), get("flow.flow.test"), arguments) == arguments


def test_a_step_of_a_kind_no_screen_names_is_given_as_it_came():
    steps = {"steps": [{"id": "s1", "kind": "Hacer otra cosa"}, {"id": "s2", "kind": "ask", "on_no": "Lo que sea"}]}
    given = given_as_codes(SimpleNamespace(language="es"), get("flow.flow.create"), json.dumps(steps))
    assert json.loads(given) == steps


#: The kind of each datum an event brings, by the plain name the assistant reads: no screen says it, the editor only
#: picks the input that fits it.
DATUM_KINDS = {
    "amount": "Importe",
    "choice": "Opción de una lista",
    "yes_no": "Sí o no",
    "date": "Fecha",
    "time": "Hora",
    "date_time": "Fecha y hora",
    "number": "Número",
    "id": "Registro",
    "text": "Texto",
    "empty": "Vacío",
}


def test_the_kind_of_each_datum_an_event_brings_reaches_the_model_by_its_name_whatever_the_datum_is_called():
    """Each datum is a key of its own (``input.total``), not the name of a field: the kinds under it are named all the
    same."""
    kinds = {f"input.{kind}": kind for kind in DATUM_KINDS}
    said = {f"input.{kind}": name for kind, name in DATUM_KINDS.items()}
    assert read_as("flow.event.sample", {"kinds": kinds}, "es") == {"kinds": said}
    assert read_as("flow.flow.test", {"sample": {"kinds": kinds}}, "es") == {"sample": {"kinds": said}}


def test_the_data_an_event_of_the_catalogue_brings_reach_the_model_by_the_name_of_their_kind():
    data = {"total": {"name": "Total", "kind": "amount"}, "paid": {"name": "Paid", "kind": "yes_no"}}
    told = read_as("flow.catalog.read", {"events": [{"data": data}]}, "es")
    assert told == {"events": [{"data": {"total": {"name": "Total", "kind": "Importe"}, "paid": {"name": "Paid", "kind": "Sí o no"}}}]}
