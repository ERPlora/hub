"""A value its screens name reaches the model by that name in place of its code, and the name it gives back is taken.

With a code and its name side by side the model now and then wrote both («Esperando (waiting)»), however clearly it was
asked for the name alone: it cannot write a code it never reads.
"""

import json
from typing import Literal
from uuid import UUID

from live import assistant as shared
from live.context import OperationContext
from live.operations import Operation
from ninja import Field, Schema

from apps.demo.models import Item
from base import assistant
from base.assistant.screen_words import given_as_codes, told_by_name
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.test_services_assistant import ASK, asked, call, turn

__all__ = ["in_business_a"]

SCREEN_NAMES = shared.SCREEN_NAMES
ITEM = "0190a3b4-0000-7000-8000-000000000001"

Status = Literal["open", "done"]


class RowOut(Schema):
    status: Status


class FiguresOut(Schema):
    status: Status
    note: str
    rows: list[RowOut]
    weekday: int = Field(json_schema_extra={shared.CHOICES_OF: "status"})
    item_id: UUID = Field(json_schema_extra={shared.REFERS: {"read": "demo.item.detail", "by": "id", "name": ["name"]}})
    done: bool


class StatusIn(Schema):
    status: Status | None = None
    statuses: list[Status] = Field([], json_schema_extra={shared.CHOICES_OF: "status"})
    note: str = ""


def figures(answer: dict | None = None) -> Operation:
    return Operation(
        name="demo.item.figures",
        kind="query",
        permission="demo.view",
        input=StatusIn,
        output=FiguresOut,
        expose_api=False,
        ai={"description": "A read with closed lists."},
        fn=lambda ctx, data: answer or {},
    )


def ctx(language: str = "es") -> OperationContext:
    return OperationContext(scope=A, actor="ana", permissions=frozenset({"demo.view"}), language=language)


# ── What the model reads ─────────────────────────────────────────────────────────────────────────────────────────


@HUB_DB
def test_a_value_of_a_closed_list_reaches_the_model_by_its_screen_name_in_place_of_its_code():
    answer = {"status": "open", "note": "open", "rows": [{"status": "done"}, {"status": "open"}]}
    outcome = assistant.tools.run(ctx(), figures({**answer, "weekday": 0, "item_id": ITEM, "done": True}), "{}")
    told = json.loads(outcome.content)
    assert outcome.outcome == "ok", outcome.content
    assert (told["status"], told["note"], told["rows"]) == ("Abierto", "open", [{"status": "Hecho"}, {"status": "Abierto"}])
    assert "open" not in json.dumps(told[SCREEN_NAMES] if SCREEN_NAMES in told else {})


def test_a_record_named_by_its_id_and_a_yes_or_no_keep_their_value_and_their_name_beside_it():
    names = {"item_id": {ITEM: "Croquetas"}, "done": {"true": "Hecho: sí"}, "status": {"open": "Abierto"}}
    told = told_by_name(figures(), {"status": "open", "item_id": ITEM, "done": True, SCREEN_NAMES: names})
    assert (told["status"], told["item_id"], told["done"]) == ("Abierto", ITEM, True)
    assert told[SCREEN_NAMES] == {"item_id": {ITEM: "Croquetas"}, "done": {"true": "Hecho: sí"}}


def test_a_whole_number_its_screens_name_is_told_by_its_name_and_a_code_without_one_as_it_is():
    answer = {"weekday": 1, "status": "done", SCREEN_NAMES: {"weekday": {"1": "Martes"}}}
    assert told_by_name(figures(), answer) == {"weekday": "Martes", "status": "done"}


def test_an_answer_without_names_reaches_the_model_as_it_came():
    assert told_by_name(figures(), {"status": "open"}) == {"status": "open"}


# ── What the model gives back ────────────────────────────────────────────────────────────────────────────────────


@HUB_DB
def test_the_screen_name_of_a_closed_list_given_back_is_taken_as_its_code_in_the_persons_language():
    given = json.loads(given_as_codes(ctx("es"), figures(), json.dumps({"status": "abierto ", "statuses": ["Hecho", "open"]})))
    assert (given["status"], given["statuses"]) == ("open", ["done", "open"])
    assert json.loads(given_as_codes(ctx("en"), figures(), '{"status": "Done"}')) == {"status": "done"}


@HUB_DB
def test_a_code_a_free_text_and_what_names_nothing_are_given_as_they_came():
    for arguments in ('{"status": "open"}', '{"status": "Abierto", "note": "Abierto"}', '{"status": "zzz"}', "[1]", "{"):
        expected = '{"status": "open", "note": "Abierto"}' if "note" in arguments else arguments
        assert given_as_codes(ctx("es"), figures(), arguments) == expected


@HUB_DB
def test_a_tool_run_for_the_model_anywhere_takes_the_name_it_gives_back_as_its_code():
    """An automation's assistant step runs its tools without the chat's card: the name the model read still runs."""
    echo = Operation(
        name="demo.item.echo",
        kind="query",
        permission="demo.view",
        input=StatusIn,
        output=StatusIn,
        expose_api=False,
        ai={"description": "Answers what it was given."},
        fn=lambda ctx, data: {"status": data.status, "note": data.status or ""},
    )
    outcome = assistant.tools.run(ctx(), echo, '{"status": "Hecho"}')
    assert json.loads(outcome.content) == {"status": "Hecho", "statuses": [], "note": "done"}


@HUB_DB
def test_a_write_asked_for_in_the_chat_with_a_screen_name_shows_its_card_and_runs_with_the_code():
    """The chat checks a write's data before it draws its card: the name is taken as the code before that check."""
    write = call("demo.item.create", {"name": "Mesa 4", "status": "Hecho"})
    drawn = turn(write)
    assert drawn["confirm"] is not None, drawn["append"]
    done = turn(*drawn["pending"], decision={"call_id": "c1", "accepted": True}, messages=[ASK, asked(write)])
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert Item.objects.get(name="Mesa 4").status == "done"
