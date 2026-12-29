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

from base import assistant
from base.assistant.screen_words import given_as_codes, told_by_name
from base.tenancy.tests.business import HUB_DB, A, in_business_a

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
    content = json.dumps({"status": "open", "item_id": ITEM, "done": True, SCREEN_NAMES: names})
    told = json.loads(told_by_name(figures(), content))
    assert (told["status"], told["item_id"], told["done"]) == ("Abierto", ITEM, True)
    assert told[SCREEN_NAMES] == {"item_id": {ITEM: "Croquetas"}, "done": {"true": "Hecho: sí"}}


def test_a_whole_number_its_screens_name_is_told_by_its_name_and_a_code_without_one_as_it_is():
    content = json.dumps({"weekday": 1, "status": "done", SCREEN_NAMES: {"weekday": {"1": "Martes"}}})
    assert json.loads(told_by_name(figures(), content)) == {"weekday": "Martes", "status": "done"}


def test_an_answer_without_names_or_with_an_error_reaches_the_model_as_it_came():
    for content in ('{"status":"open"}', '{"error":{"code":"x","message":"y"}}', "not json"):
        assert told_by_name(figures(), content) == content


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
