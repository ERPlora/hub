"""What the assistant's model reads of the state of an automation: beside its code, the words of its row on the screen,
in the person's language. «unfinished» is an automation that is on but lacks a permission its steps ask for."""

import json
from pathlib import Path

import pytest
from live.assistant import SCREEN_NAMES
from live.assistant.screen_names import screen_names
from live.operations import get

from base import assistant

from .conftest import HUB_DB, ctx_for, make_flow

pytestmark = HUB_DB

LOCALE = Path(__file__).parents[1] / "frontend" / "locale"


def screen(language: str) -> dict:
    """What the screens of Automations say, in ``language``."""
    return json.loads((LOCALE / f"{language}.json").read_text())["flow"]


#: What the rows of «Your automations» say, in Spanish.
SCREEN = screen("es")


def test_each_state_of_the_list_reaches_the_model_named_as_its_row_says_it():
    make_flow("On")
    make_flow("Paused", enabled=False)
    make_flow("Half built", grants=[])
    op = get("flow.flow.list")
    written = op(ctx_for(language="es"), op.input.model_validate({})).model_dump(mode="json")
    assert screen_names(op, written, "es")["rows.state"] == {
        "active": SCREEN["active"],
        "paused": SCREEN["paused"],
        "unfinished": SCREEN["unfinished"],
    }


def told(name: str, arguments: dict, language: str) -> dict:
    """What the model reads of the tool ``name`` run by the business's administrator, who speaks ``language``."""
    outcome = assistant.tools.run(ctx_for(language=language), get(name), json.dumps(arguments))
    assert outcome.outcome == "ok", outcome.content
    return json.loads(outcome.content)


@pytest.mark.parametrize("language", ["es", "en"])
def test_the_permission_an_automation_lacks_reaches_the_model_as_its_permissions_tab_names_it(language):
    """It answered «necesita el permiso para crear tareas (`task.task.create`)» where the tab says «Crear una tarea»."""
    flow = make_flow("Half built", grants=[])
    named = {"task.task.create": screen(language)["actions"]["task__task__create"]}
    answer = told("flow.flow.detail", {"id": str(flow.id)}, language)
    assert answer["missing_grants"] == ["task.task.create"]
    assert {path: answer[SCREEN_NAMES][path] for path in ("missing_grants", "required_grants")} == {
        "missing_grants": named,
        "required_grants": named,
    }
    rows = told("flow.flow.list", {}, language)
    assert rows[SCREEN_NAMES]["rows.missing_grants"] == named
