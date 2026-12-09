"""What the assistant's model reads of the state of an automation: beside its code, the words of its row on the screen,
in the person's language. «unfinished» is an automation that is on but lacks a permission its steps ask for."""

import json
from pathlib import Path

from live.assistant.screen_names import screen_names
from live.operations import get

from .conftest import HUB_DB, ctx_for, make_flow

pytestmark = HUB_DB

#: What the rows of «Your automations» say, in Spanish.
SCREEN = json.loads((Path(__file__).parents[1] / "frontend" / "locale" / "es.json").read_text())["flow"]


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
