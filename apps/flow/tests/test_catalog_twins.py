"""A record an action takes two ways, by its id or by the words a person says it by, is one datum of «Add information»
(FLOW-F11): the catalog names, beside the words, the datum that takes the same record by its id (``by_id``), and the
editor offers the two as one."""

from uuid import UUID

import pytest
from live.operations import Operation
from ninja import Schema
from pydantic import Field, ValidationError

from apps.flow import queries

from .conftest import HUB_DB, A, run

pytestmark = HUB_DB

AN_ID = "0190b5e2-7c4a-7d3e-9f10-2a3b4c5d6e7f"
#: What a person may say a record by, of each type of datum: a text (a name, a number) or a day.
SAID = {"string": "Ana", "date": "2026-12-01"}


def by_id(action: str) -> dict[str, str]:
    """``{words: id}`` the catalog declares for ``action``."""
    actions = {one.name: one for one in run("flow.catalog.read").actions}
    return {field.name: field.by_id for field in actions[action].fields if field.by_id}


def test_the_person_who_does_a_task_is_one_datum_by_their_name_or_by_their_id():
    assert by_id("task.task.create") == {"project": "project_id", "parent": "parent_id", "assignee": "assigned_to_id"}


@pytest.mark.parametrize(
    ("action", "words", "id_"),
    [
        ("task.task.complete", "task", "id"),
        ("customer.customer.detail", "customer", "id"),
        ("inventory.product.update", "product", "id"),
        ("modifier.link.detach", "product", "product_id"),
        ("appointment.appointment.confirm", "number", "id"),
        ("invoice.invoice.get", "number", "invoice_id"),
        ("whatsapp_inbox.conversation.flag", "conversation", "id"),
        ("reservation.blocked_date.get", "date", "id"),
    ],
)
def test_the_record_an_action_acts_on_is_one_datum_by_its_words_or_by_its_id(action, words, id_):
    assert by_id(action)[words] == id_


def test_a_list_of_records_is_one_datum_by_their_names_or_by_their_ids():
    assert by_id("customer.customer.set_tags")["tags"] == "tag_ids"


class _Booked(Schema):
    table: str = Field(description="The table, by its number.")
    table_id: UUID | None = Field(None, description="The table's id.")
    event: str | None = Field(None, description="The event, by its name.", json_schema_extra={"name_of": "event_id"})
    event_id: UUID = Field(description="The event's id.")


def test_a_datum_the_action_requires_is_no_alternative_to_another():
    op = Operation(
        name="demo.booked.check",
        kind="query",
        permission=None,
        input=_Booked,
        output=Schema,
        expose_api=False,
        ai=None,
        fn=lambda ctx, data: None,
    )
    fields = queries.catalog.action_fields(op)
    assert {field["name"]: field["by_id"] for field in fields} == {
        "table": None,
        "table_id": None,
        "event": None,
        "event_id": None,
    }


def _complaints(model: type[Schema], data: dict) -> set[tuple]:
    """What ``model`` says is wrong with ``data``: where and what."""
    try:
        model.model_validate(data)
    except ValidationError as error:
        return {(tuple(err["loc"]), err["msg"]) for err in error.errors()}
    return set()


def _declaring(model: type[Schema], name: str) -> type[Schema]:
    """The schema of ``model``'s ancestry that declares the datum ``name``: the part that says which record it takes."""
    return next(cls for cls in model.__mro__ if name in getattr(cls, "__annotations__", {}))


def said_two_ways(op: Operation, fields: list[dict]) -> list[tuple[str, str]]:
    """``(id, words)`` of each record ``op`` needs said one way or the other, judged by its own validation: an optional
    id that alone stops what the input says is missing, and an optional text or day that alone stops it too."""
    optional = {field["name"]: field["type"] for field in fields if not field["required"]}
    found = []
    for id_ in (name for name, kind in optional.items() if kind == "uuid"):
        model = _declaring(op.input, id_)
        missing = _complaints(model, {})
        named = missing - _complaints(model, {id_: AN_ID})
        said = {name: SAID[kind] for name, kind in optional.items() if kind in SAID and name in model.model_fields}
        found += [(id_, words) for words, value in said.items() if named and not named & _complaints(model, {words: value})]
    return found


def test_every_record_an_action_of_the_catalog_takes_by_its_id_or_by_its_words_is_one_datum():
    """The class, over the whole catalog: never «Id» beside «Task», nor «Invoice» beside «Number» (hub#2884)."""
    ops = queries.catalog.ask_first_catalog(A)
    twice = []
    for action in run("flow.catalog.read").actions:
        fields = [field.model_dump() for field in action.fields]
        declared = {field["by_id"] for field in fields}
        paired = {field["name"] for field in fields if field["by_id"]}
        found = said_two_ways(ops[action.name], fields)
        twice += [f"{action.name}: {id_} / {words}" for id_, words in found if id_ not in declared and words not in paired]
    assert twice == []


@pytest.mark.parametrize(("action", "pair"), [("task.task.complete", ("id", "task")), ("reservation.blocked_date.get", ("id", "date"))])
def test_the_check_finds_a_record_said_two_ways_that_the_catalog_does_not_declare(action, pair):
    op = queries.catalog.ask_first_catalog(A)[action]
    fields = [{**field, "by_id": None} for field in queries.catalog.action_fields(op)]
    assert said_two_ways(op, fields) == [pair]
