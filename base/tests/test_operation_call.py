"""How the API's documentation tells an operation is called and the tasks of the manual it takes part in
(``base.operation_call``)."""

from live.operations import Operation
from ninja import Schema
from pydantic import ConfigDict, Field

from base.operation_call import call_of, described, written

FIND_TASKS = [{"id": "DEMO-F01", "title": "Find a customer"}, {"id": "DEMO-F04", "title": "Merge two customers"}]


class FoundIn(Schema):
    model_config = ConfigDict(json_schema_extra={"examples": [{"name": "Lucía", "limit": 5}, {"name": "Ana"}]})

    name: str
    limit: int = 20


class NothingIn(Schema):
    pass


class FiltersIn(Schema):
    search: str = ""


class RenameIn(Schema):
    id: int
    name: str = Field(examples=["Bar"])


class RenamedIn(Schema):
    name: str = Field(examples=["Bar", "Pub"])
    notes: str = ""
    copies: int = Field(default=1, examples=[2], alias="times")


class ThingOut(Schema):
    id: int


def declared(input: type[Schema]) -> Operation:
    def fn(ctx, data):
        raise AssertionError("a description runs no operation")

    return Operation(
        name="demo.thing.find", kind="query", permission="demo.view", input=input, output=ThingOut, expose_api=False,
        ai=None, fn=fn,
    )


def test_a_call_with_an_example_is_shown_with_its_first_one_and_the_tasks_it_takes_part_in():
    assert described("Finds customers.", declared(FoundIn), "get", "/api/demo/things", FIND_TASKS) == (
        "Finds customers.\n\n"
        "**How to call it:**\n\n"
        "```js\n"
        """client.api.call('demo.thing.find', {"name":"Lucía","limit":5})\n"""
        "```\n\n"
        "With an API key: `GET /api/demo/things`\n\n"
        "**In the manual:**\n\n"
        "- Find a customer (`DEMO-F01`)\n"
        "- Merge two customers (`DEMO-F04`)"
    )


def test_a_call_that_takes_no_data_is_shown_with_an_empty_object_and_no_task_says_no_manual():
    assert described("Counts them.", declared(NothingIn), "post", "/api/demo/things/count", []) == (
        "Counts them.\n\n"
        "**How to call it:**\n\n"
        "```js\n"
        "client.api.call('demo.thing.find', {})\n"
        "```\n\n"
        "With an API key: `POST /api/demo/things/count`"
    )


def test_without_an_example_the_data_it_takes_are_left_to_fill_in_even_when_none_is_required():
    assert "client.api.call('demo.thing.find', {...})" in described("", declared(FiltersIn), "get", "/things", [])
    assert "client.api.call('demo.thing.find', {...})" in described("", declared(RenameIn), "post", "/rename", [])


def test_without_an_example_of_all_of_it_the_data_show_their_own_while_each_one_required_has_one():
    assert "client.api.call('demo.thing.find', {\"name\":\"Bar\",\"times\":2})" in described(
        "", declared(RenamedIn), "post", "/rename", []
    )
    assert "client.api.call('demo.thing.find', {...})" in described("", declared(RenameIn), "post", "/rename", [])


def test_an_operation_that_says_nothing_of_itself_starts_with_how_it_is_called():
    assert described("", declared(NothingIn), "get", "/things", []).startswith("**How to call it:**\n\n")


def test_what_was_written_is_told_apart_from_what_the_document_adds():
    op = declared(FoundIn)
    assert written(described("Finds customers.\n\nBy name.", op, "get", "/things", FIND_TASKS)) == (
        "Finds customers.\n\nBy name."
    )
    assert written(described("", op, "get", "/things", FIND_TASKS)) == ""
    assert written("Finds customers.") == "Finds customers."


def test_a_program_reads_how_an_operation_is_called():
    assert call_of("demo.thing.find") == {"client": "client.api.call", "operation": "demo.thing.find"}
