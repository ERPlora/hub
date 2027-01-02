"""What an automation carries that the card of the assistant of the browser cannot say by itself — a condition, a text
with data of the automation, a day of the week — said as the editor says it, by the reads that card asks."""

import json

import pytest
from django.utils import translation

from base.operation_words import record_read, words_of

from .conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB

CLOSED_WITH_A_DIFFERENCE = {"input.difference": {"neq": 0}}


@pytest.mark.parametrize(("language", "label"), [("es", "Diferencia distinto de 0"), ("en", "Difference not equal to 0")])
def test_a_condition_is_said_as_the_editor_says_it(language, label):
    """A new automation said «Solo cuando: Input.difference: Neq: 0»: its «Only when…» went as its codes."""
    said = run(
        "flow.condition.get",
        {"when": json.dumps(CLOSED_WITH_A_DIFFERENCE), "event": "cash_register.session.closed"},
        ctx=ctx_for(language=language),
    )
    assert said.model_dump() == {"label": label}


def test_two_comparisons_are_said_one_after_the_other():
    when = {"input.total": {"gte": 10000}, "input.difference": {"neq": 0}}
    said = run("flow.condition.get", {"when": json.dumps(when)}, ctx=ctx_for(language="es"))
    assert said.label == "Total mayor o igual que 10000; Diferencia distinto de 0"


def test_a_condition_that_says_nothing_has_no_words():
    assert run("flow.condition.get", {"when": "{}"}).label is None


@pytest.mark.parametrize(
    ("language", "label"),
    [("es", "Revisar el descuadre de la caja «Número»"), ("en", "Revisar el descuadre de la caja “Number”")],
)
def test_a_datum_of_the_automation_inside_a_text_is_said_by_its_name(language, label):
    """A step's task said «Revisar el descuadre de la caja {{input.number}}»: the datum went by its path."""
    said = run("flow.text.get", {"text": "Revisar el descuadre de la caja {{input.number}}"}, ctx=ctx_for(language=language))
    assert said.model_dump() == {"label": label}


def test_a_text_without_data_has_no_words_of_its_own():
    """The card says it as it is: a date in it, in the person's language."""
    assert run("flow.text.get", {"text": "2027-01-04"}).label is None


@pytest.mark.parametrize(
    ("operation", "path"),
    [
        ("flow.flow.create", "trigger.filter"),
        ("flow.flow.update", "trigger.filter"),
        ("flow.draft.propose", "definition.trigger.filter"),
        ("flow.flow.create", "steps.run_if"),
        ("flow.flow.create", "steps.when"),
    ],
)
def test_each_condition_of_an_automation_on_its_card_is_said_by_the_condition_read(operation, path):
    assert record_read(operation, path)["read"] == "flow.condition.get"


def test_the_only_when_of_an_event_is_read_with_its_event():
    assert record_read("flow.flow.create", "trigger.filter")["within"] == ["event"]


@pytest.mark.parametrize(
    "path",
    ["steps.params", "steps.title", "steps.details", "steps.prompt", "steps.url", "steps.body", "steps.waiting.params", "steps.waiting.unanswered.params"],
)
def test_each_text_a_run_fills_with_data_on_its_card_is_said_by_the_text_read(path):
    assert record_read("flow.flow.create", path)["read"] == "flow.text.get"


def test_a_weekly_automation_says_its_day_by_its_name():
    """A weekly automation said «Día de la semana: 0» for Monday."""
    with translation.override("es"):
        days = words_of("flow.flow.create")["trigger"]["fields"]["weekday"]["options"]
    assert (days["0"], days["6"]) == ("Lunes", "Domingo")


def test_the_card_names_a_condition_through_the_read_of_the_name_of_a_datum():
    """What the card of the browser asks: the condition as JSON, beside the event of its trigger."""
    asked = {
        "operation": "flow.flow.create",
        "datum": "trigger.filter",
        "value": json.dumps(CLOSED_WITH_A_DIFFERENCE),
        "beside": json.dumps({"event": "cash_register.session.closed"}),
    }
    assert run("base.operation.name", asked, ctx=ctx_for(language="es")).name == "Diferencia distinto de 0"


def test_the_card_names_a_long_text_of_a_step_through_the_same_read():
    prompt = "Resume el día {{input.number}}. " * 100
    asked = {"operation": "flow.flow.create", "datum": "steps.prompt", "value": prompt, "beside": "{}"}
    assert run("base.operation.name", asked, ctx=ctx_for(language="es")).name.startswith("Resume el día «Número».")
