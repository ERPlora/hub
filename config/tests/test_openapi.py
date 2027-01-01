"""The hub's OpenAPI document names every schema after the app that owns it, so two apps' schemas never collide."""

import pytest
from live.operations import Operation, registry
from ninja import Query, Router, Schema
from pydantic import ConfigDict, Field

from apps.appointment.schemas.settings import SettingsIn as AppointmentSettingsIn
from apps.demo.schemas import ItemRefIn as DemoItemRefIn
from apps.kitchen.schemas.fields import ItemRefIn as KitchenItemRefIn
from apps.printing.schemas.devices import DeviceOut as PrintingDeviceOut
from apps.printing.schemas.jobs import JobCreateIn
from apps.sale.schemas.settings import SettingsOut as SaleSettingsOut
from apps.table.schemas.settings import SettingsIn as TableSettingsIn
from apps.table.schemas.settings import SettingsOut as TableSettingsOut
from base import workbook_tasks
from base.schemas.devices import DeviceOut as BaseDeviceOut
from config.api import build_api

REF = "#/components/schemas/"

router = Router()


@router.get("/table", response=TableSettingsOut)
def table_settings(request):
    return None


@router.get("/sale", response=SaleSettingsOut)
def sale_settings(request):
    return None


@router.get("/base-device", response=BaseDeviceOut)
def base_device(request):
    return None


@router.get("/printing-device", response=PrintingDeviceOut)
def printing_device(request):
    return None


@router.post("/kitchen")
def kitchen_item_serve(request, payload: KitchenItemRefIn):
    return None


@router.post("/demo")
def demo_item_delete(request, payload: DemoItemRefIn):
    return None


@router.post("/job")
def job_create(request, payload: JobCreateIn):
    return None


@router.post("/both")
def both_settings(request, table: TableSettingsIn, appointment: AppointmentSettingsIn):
    return None


probe = build_api(urls_namespace="config-test-openapi")
probe.add_router("", router)


def document() -> dict:
    return probe.get_openapi_schema(path_prefix="")


def response_ref(path: str) -> str:
    return document()["paths"][path]["get"]["responses"][200]["content"]["application/json"]["schema"]["$ref"]


def body_ref(path: str) -> str:
    return document()["paths"][path]["post"]["requestBody"]["content"]["application/json"]["schema"]["$ref"]


def test_each_route_cites_the_schema_of_its_own_app():
    assert response_ref("/table") == f"{REF}table.SettingsOut"
    assert response_ref("/sale") == f"{REF}sale.SettingsOut"
    assert body_ref("/kitchen") == f"{REF}kitchen.ItemRefIn"
    assert body_ref("/demo") == f"{REF}demo.ItemRefIn"


def test_two_apps_schemas_of_the_same_name_keep_their_own_fields():
    schemas = document()["components"]["schemas"]
    assert "timer_warning_minutes" in schemas["table.SettingsOut"]["properties"]
    assert "receipt_copies" not in schemas["table.SettingsOut"]["properties"]
    assert set(schemas["kitchen.ItemRefIn"]["properties"]) == {"id"}
    assert set(schemas["demo.ItemRefIn"]["properties"]) == {"id", "called"}


def test_one_route_taking_two_apps_schemas_of_the_same_name_names_both_after_their_app():
    body = document()["paths"]["/both"]["post"]["requestBody"]["content"]["application/json"]["schema"]
    assert {field["$ref"] for field in body["properties"].values()} == {
        f"{REF}table.SettingsIn",
        f"{REF}appointment.SettingsIn",
    }


def test_the_platforms_schemas_are_named_after_base_and_a_libraries_after_its_package():
    assert response_ref("/base-device") == f"{REF}base.DeviceOut"
    assert response_ref("/printing-device") == f"{REF}printing.DeviceOut"
    assert "pydantic.JsonValue" in document()["components"]["schemas"]


# ── What each call is for, and how one looks ─────────────────────────────────────────────────────────────────────


class FoundIn(Schema):
    model_config = ConfigDict(json_schema_extra={"examples": [{"name": "Lucía", "limit": 5}]})

    name: str = Field(description="Part of its name.")
    limit: int = 20
    page: int = Field(default=1, examples=[2, 3])


FIND_TASK = {"id": "DEMO-F01", "title": "Find a customer"}


@pytest.fixture
def described(monkeypatch) -> dict:
    """The document of two routes of one operation each: one says nothing of it and takes part in a task of the
    WORKBOOKs, the other has words of its own and takes part in none."""

    def find(ctx, data):
        """Finds the customers whose name has those letters."""

    for name in ("demo.thing.find", "demo.thing.rename"):
        op = Operation(
            name=name, kind="query", permission="demo.view", input=FoundIn, output=BaseDeviceOut, expose_api=False,
            ai={"description": "Find a customer; ask the person which one."}, fn=find,
        )
        monkeypatch.setitem(registry, name, op)
    monkeypatch.setattr(workbook_tasks, "tasks_of", lambda name: [FIND_TASK] if name == "demo.thing.find" else [])
    routes = Router()

    @routes.get("/find", operation_id="demo.thing.find")
    def thing_find(request, params: Query[FoundIn]):
        return None

    @routes.post("/rename", operation_id="demo.thing.rename", description="Renames it.")
    def thing_rename(request, payload: FoundIn):
        return None

    api = build_api(urls_namespace="config-test-openapi-described")
    api.add_router("", routes)
    return api.get_openapi_schema(path_prefix="")


def test_a_call_says_what_its_operation_is_for_unless_its_route_says_it(described):
    assert described["paths"]["/find"]["get"]["description"] == "Finds the customers whose name has those letters."
    assert described["paths"]["/rename"]["post"]["description"] == "Renames it."


def test_a_call_that_is_no_operation_is_left_without_a_description():
    assert "description" not in document()["paths"]["/table"]["get"]


def test_a_call_names_the_tasks_of_the_workbooks_its_operation_takes_part_in(described):
    assert described["paths"]["/find"]["get"]["x-workbook"] == [FIND_TASK]
    assert described["paths"]["/rename"]["post"]["x-workbook"] == []


def test_a_call_that_is_no_operation_names_no_task():
    assert "x-workbook" not in document()["paths"]["/table"]["get"]


def test_the_data_of_a_query_take_their_value_in_the_example_of_its_input(described):
    shown = {one["name"]: one.get("example") for one in described["paths"]["/find"]["get"]["parameters"]}
    assert shown == {"name": "Lucía", "limit": 5, "page": 2}
    # OpenAPI reads the ``examples`` of a parameter as a map of named ones, never as a list.
    assert all("examples" not in one for one in described["paths"]["/find"]["get"]["parameters"])


def test_a_body_keeps_the_example_of_its_schema(described):
    assert described["components"]["schemas"]["config.FoundIn"]["examples"] == [{"name": "Lucía", "limit": 5}]
