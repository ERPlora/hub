"""A list or an object the model writes as JSON text (``"[\\"task.task.create\\"]"``) where its tool takes a list or an
object: the Hub takes it as that list or object, as the MCP SDK does with a tool's arguments, instead of refusing it with
«Input should be a valid list» however often the model hears so. A datum its tool takes as text keeps its text.

Seen in the assistant reading the catalog of Automations with ``names`` as text, again and again, and changing an
automation with its ``steps`` as text, once even as text inside text (FLOW-F17, BASE-F93)."""

import datetime
import json

import pytest
from django.utils import translation
from live import assistant as shared
from live.operations import AI, Operation
from ninja import Field, Schema
from pydantic import field_validator

from apps.task.models import Task
from base import assistant
from base.models import Membership
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.assistant_context import asked, shown, turn
from base.tests.test_services_data import person

__all__ = ["in_business_a"]


class Place(Schema):
    city: str


class SampleIn(Schema):
    names: list[str] | None = None
    place: Place | None = None
    extra: dict = Field(default_factory=dict)
    title: str = ""
    country: str = ""
    day: datetime.date | None = None

    @field_validator("country", mode="before")
    @classmethod
    def _known_country(cls, value):
        code = value.strip().upper() if isinstance(value, str) else ""
        if code not in ("", "ES", "FR"):
            raise ValueError("Enter a country code, such as ES or FR.")
        return code


SAMPLE = Operation(
    name="testapp.sample.read",
    kind="query",
    permission="testapp.view",
    input=SampleIn,
    output=SampleIn,
    expose_api=False,
    ai=AI(description="Reads a sample."),
    fn=lambda ctx, data: data,
    database=False,
)


def taken(**data) -> dict:
    return json.loads(assistant.arguments.taken(SAMPLE, json.dumps(data)))


def test_a_list_an_object_and_a_dictionary_written_as_text_are_taken_as_what_they_write():
    assert taken(names='["task", "customer"]', place='{"city": "Madrid"}', extra='{"a": 1}') == {
        "names": ["task", "customer"],
        "place": {"city": "Madrid"},
        "extra": {"a": 1},
    }


def test_a_list_written_as_text_inside_text_is_taken_too():
    assert taken(names=json.dumps(json.dumps(["task"]))) == {"names": ["task"]}


def test_a_datum_its_tool_takes_as_text_keeps_the_text_that_reads_like_a_list():
    assert taken(title='["Call Ana"]') == {"title": '["Call Ana"]'}
    assert taken(names='["task"]', title='["Call Ana"]') == {"names": ["task"], "title": '["Call Ana"]'}


def test_what_writes_no_list_nor_object_is_left_for_the_tool_to_refuse():
    assert taken(names="task, customer", place="7") == {"names": "task, customer", "place": "7"}


def test_a_text_its_tool_refuses_for_what_it_says_stays_the_text_the_tool_refuses():
    assert taken(country='["FR"]', day='["2026-12-01"]') == {"country": '["FR"]', "day": '["2026-12-01"]'}
    assert taken(names='["task"]', country="[]") == {"names": ["task"], "country": "[]"}


@pytest.mark.parametrize("arguments", ['{"names": ["task"]}', "", "[1]", "not json"])
def test_arguments_with_nothing_to_take_come_back_as_they_came(arguments):
    assert assistant.arguments.taken(SAMPLE, arguments) == arguments


@pytest.fixture
def owner():
    with translation.override("es"):
        yield person(Membership.Role.OWNER)


def call(name: str, **arguments) -> dict:
    return {"call_id": "c1", "name": shared.tool_name(name), "arguments": json.dumps(arguments)}


@HUB_DB
def test_the_catalog_of_automations_read_with_its_names_written_as_text_reads_those_names(owner):
    asking = call("flow.catalog.read", names='["task.task.create"]')

    plan = turn(owner, [{"role": "user", "content": "¿Qué puede hacer una automatización con tareas?"}, asked(asking)], [asking])

    [told] = plan["append"]
    catalog = json.loads(told["content"])
    assert "error" not in catalog
    assert [action["name"] for action in catalog["actions"]] == ["task.task.create"]


@HUB_DB
def test_a_change_with_a_list_written_as_text_shows_that_list_on_its_card_and_saves_it(owner):
    task = Task.objects.create(title="Llamar a Ana")
    asking = call("task.task.update", id=str(task.id), tags='["urgente"]')
    messages = [{"role": "user", "content": "Ponle la etiqueta urgente a la tarea de llamar a Ana"}, asked(asking)]

    plan = turn(owner, messages, [asking])
    assert plan["confirm"] is not None, plan["append"]
    assert ("tags", "list", ["urgente"]) in shown(plan["confirm"]["fields"])
    [waiting] = plan["pending"]
    plan = turn(owner, messages, [waiting], decision={"call_id": "c1", "accepted": True})

    [ran] = plan["executed"]
    assert ran["outcome"] == "ok", plan["append"]
    task.refresh_from_db()
    assert task.tags == ["urgente"]
