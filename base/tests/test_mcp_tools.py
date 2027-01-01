"""The tools the MCP door offers, cut from the hub's own OpenAPI document: one per published operation."""

import json
import re

from live.operations import registry

from base import api_docs
from base.mcp_tools import PAGE_SIZE, page, tools

#: The names every client takes, models' providers included.
NAME = re.compile(r"[a-zA-Z0-9_-]{1,64}")


def _refs(node: object) -> set[str]:
    return set(re.findall(r'"\$ref": "([^"]+)"', json.dumps(node)))


def test_every_published_operation_is_one_tool_with_a_name_every_client_takes():
    published = {name for name, op in registry.items() if op.expose_api}
    assert {route.operation for route in tools().values()} == published
    assert len(tools()) == len(published)
    assert all(NAME.fullmatch(name) for name in tools())
    assert tools()["task-task-list"].operation == "task.task.list"


def test_what_a_tool_says_is_what_the_documentation_says():
    document = api_docs.public_document({"task"})
    listed = document["paths"]["/api/task/tasks"]["get"]
    tool = tools()["task-task-list"].tool
    assert tool.description == listed["description"]
    assert tool.title == listed["summary"]
    assert set(tool.input_schema["properties"]) == {parameter["name"] for parameter in listed["parameters"]}
    assert tool.input_schema["properties"]["status"]["description"].startswith("Keep the tasks in this status")


def test_a_command_takes_the_fields_of_its_body():
    route = tools()["task-task-create"]
    assert (route.method, route.path) == ("POST", "/api/task/tasks")
    assert "title" in route.tool.input_schema["properties"]
    assert "title" in route.tool.input_schema["required"]


def test_every_schema_is_an_object_that_stands_on_its_own():
    for name, route in tools().items():
        schema = route.tool.input_schema
        assert schema["type"] == "object", name
        told = {f"#/$defs/{one}" for one in schema.get("$defs", {})}
        assert _refs(schema) == told, name


def test_a_read_and_a_deletion_say_so():
    assert tools()["task-task-list"].tool.annotations.read_only_hint is True
    assert tools()["task-task-create"].tool.annotations.read_only_hint is False
    assert tools()["task-task-create"].tool.annotations.destructive_hint is False
    assert tools()["inventory-category-delete"].tool.annotations.destructive_hint is True


def test_the_pages_give_every_tool_once():
    every = {route.operation for route in tools().values()}
    seen, cursor, pages = [], None, 0
    while True:
        listed, cursor = page(every, cursor)
        assert len(listed) <= PAGE_SIZE
        seen += [tool.name for tool in listed]
        pages += 1
        if cursor is None:
            break
    assert pages > 1
    assert seen == sorted(tools())


def test_a_page_gives_only_what_it_is_asked():
    listed, cursor = page({"task.task.list", "no.such.operation"}, None)
    assert [tool.name for tool in listed] == ["task-task-list"] and cursor is None
