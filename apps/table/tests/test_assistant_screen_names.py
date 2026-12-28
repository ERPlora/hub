"""What the assistant's model reads of how the screens show a table: beside the code of its shown status, the words of
its row in the list of tables, in the person's language (TABLE-F02, TABLE-F04). A table out of the service view keeps
the status it has in the room, «available», while its row says «Inactive»: only the shown one carries a name, and the
tools say which of the two the person sees."""

import json
from pathlib import Path

import pytest
from django.apps import apps
from django.utils import translation
from live.assistant import SCREEN_NAMES
from live.assistant.tools import tool_spec
from live.operations import get

from base import assistant

from .conftest import HUB_DB, ctx_for, make_session, make_table, make_zone

LOCALE = Path(apps.get_app_config("table").path) / "frontend" / "locale"


def on_screen(language: str) -> dict[str, str]:
    """Each status as the list of tables says it, in ``language``."""
    return json.loads((LOCALE / f"{language}.json").read_text(encoding="utf-8"))["table"]["status"]


def told(name: str, arguments: dict) -> dict:
    """What the model reads of the tool ``name`` run by the business's administrator, who speaks Spanish."""
    outcome = assistant.tools.run(ctx_for(language="es"), get(name), json.dumps(arguments))
    assert outcome.outcome == "ok", outcome.content
    return json.loads(outcome.content)


@pytest.mark.parametrize("language", ["en", "es"])
def test_each_shown_status_is_named_as_the_list_of_tables_says_it(language):
    with translation.override(language):
        names = {code: str(name) for code, name in apps.get_app_config("table").choices["shown_status"]}
    assert names == on_screen(language)


@HUB_DB
def test_a_table_out_of_the_service_view_reaches_the_model_with_one_name_the_one_its_row_shows():
    make_table("2", zone=make_zone("Dining room"), is_active=False)
    answer = told("table.table.get", {"table": "2"})
    assert (answer["status"], answer["shown_status"]) == ("available", "inactive")
    assert answer[SCREEN_NAMES]["shown_status"] == {"inactive": "Inactiva"}
    assert "status" not in answer[SCREEN_NAMES]


@HUB_DB
def test_the_list_of_tables_names_each_shown_status_it_answers():
    room = make_zone("Dining room")
    make_table("1", zone=room)
    make_table("2", zone=room, is_active=False)
    make_table("3", zone=room, blocked=True)
    make_session(make_table("4", zone=room))
    names = told("table.table.list", {})[SCREEN_NAMES]
    said = on_screen("es")
    assert names["rows.shown_status"] == {code: said[code] for code in ("available", "inactive", "blocked", "occupied")}
    assert "rows.status" not in names


@pytest.mark.parametrize("name", ["table.table.list", "table.table.get", "table.table.update"])
def test_a_tool_that_answers_both_statuses_says_which_one_the_screens_show(name):
    assert (
        "Of its two statuses, shown_status is the one the screens show: inactive when the table is out of the service view "
        "with no check open at it, whatever its status."
    ) in tool_spec(get(name))["description"]
