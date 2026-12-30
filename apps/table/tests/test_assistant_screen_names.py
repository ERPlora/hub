"""What the assistant's model reads of how the screens show a table: in place of the codes of its statuses, the words of
its row in the list of tables, in the person's language (TABLE-F02, TABLE-F04). A table out of the service view keeps
the status it has in the room, «Disponible», while its row says «Inactiva»: the tools say which of the two the person
sees, and the list takes back the words of its rows as its filter."""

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
def test_a_table_out_of_the_service_view_reaches_the_model_with_both_statuses_in_words():
    make_table("2", zone=make_zone("Dining room"), is_active=False)
    answer = told("table.table.get", {"table": "2"})
    said = on_screen("es")
    assert (answer["status"], answer["shown_status"]) == (said["available"], said["inactive"])
    assert SCREEN_NAMES not in answer


@HUB_DB
def test_the_list_of_tables_filtered_by_the_words_of_its_rows_finds_those_tables():
    room = make_zone("Dining room")
    make_table("1", zone=room)
    make_session(make_table("4", zone=room))
    answer = told("table.table.list", {"status": on_screen("es")["occupied"]})
    assert [(row["number"], row["shown_status"]) for row in answer["rows"]] == [("4", on_screen("es")["occupied"])]


@HUB_DB
def test_the_list_of_tables_tells_each_shown_status_by_its_name():
    room = make_zone("Dining room")
    make_table("1", zone=room)
    make_table("2", zone=room, is_active=False)
    make_table("3", zone=room, blocked=True)
    make_session(make_table("4", zone=room))
    answer = told("table.table.list", {})
    said = on_screen("es")
    assert sorted(row["shown_status"] for row in answer["rows"]) == sorted(said[code] for code in ("available", "inactive", "blocked", "occupied"))
    assert SCREEN_NAMES not in answer


@pytest.mark.parametrize("name", ["table.table.list", "table.table.get", "table.table.update"])
def test_a_tool_that_answers_both_statuses_says_which_one_the_screens_show(name):
    assert (
        "Of its two statuses, shown_status is the one the screens show: inactive when the table is out of the service view "
        "with no check open at it, whatever its status."
    ) in tool_spec(get(name))["description"]
