"""``manage.py export_operation_routes``: the SPA's op → route map, written from the API's OpenAPI, and the check that
the committed one is what it writes."""

import json

import pytest
from django.conf import settings
from django.core.management import CommandError, call_command

from base.operations_catalog import ROUTE_MAP, route_map, route_map_text
from config.api import api

REGENERATE = "run `uv run python manage.py export_operation_routes` and commit frontend/generated/operations.json"

SCHEMA = {
    "paths": {
        "/api/tax/rules": {
            "post": {"operationId": "tax.rule.create", "summary": "Create a rule"},
            "get": {"operationId": "tax.rule.list"},
        },
        "/api/demo/items": {"get": {"operationId": "demo.item.list"}},
    }
}


def test_the_committed_map_is_the_one_the_api_serves():
    committed = (settings.BASE_DIR / ROUTE_MAP).read_text(encoding="utf-8")
    schema = api.get_openapi_schema()
    assert json.loads(committed) == route_map(schema), REGENERATE
    assert committed == route_map_text(schema), REGENERATE


def test_the_map_is_at_the_path_the_sdk_imports():
    assert ROUTE_MAP.as_posix() == "frontend/generated/operations.json"


def test_each_route_is_named_by_its_operation_with_its_method_and_path():
    assert route_map(SCHEMA) == {
        "tax.rule.create": {"method": "post", "path": "/api/tax/rules"},
        "tax.rule.list": {"method": "get", "path": "/api/tax/rules"},
        "demo.item.list": {"method": "get", "path": "/api/demo/items"},
    }


def test_the_file_sorts_the_operations_by_name_with_two_spaces_of_indent_and_a_final_newline():
    assert route_map_text(SCHEMA) == (
        "{\n"
        '  "demo.item.list": {\n    "method": "get",\n    "path": "/api/demo/items"\n  },\n'
        '  "tax.rule.create": {\n    "method": "post",\n    "path": "/api/tax/rules"\n  },\n'
        '  "tax.rule.list": {\n    "method": "get",\n    "path": "/api/tax/rules"\n  }\n'
        "}\n"
    )


def test_it_writes_the_map_the_api_serves_and_says_how_many_routes(settings, tmp_path, capsys):
    settings.BASE_DIR = tmp_path
    (tmp_path / ROUTE_MAP).parent.mkdir(parents=True)
    call_command("export_operation_routes")
    schema = api.get_openapi_schema()
    assert (tmp_path / ROUTE_MAP).read_text(encoding="utf-8") == route_map_text(schema)
    assert f"{len(route_map(schema))} routes written to {tmp_path / ROUTE_MAP}" in capsys.readouterr().out


def test_a_map_it_cannot_write_stops_it_with_the_reason(settings, tmp_path):
    settings.BASE_DIR = tmp_path / "nowhere"
    with pytest.raises(CommandError, match=r"export_operation_routes: .*operations\.json"):
        call_command("export_operation_routes", verbosity=0)
