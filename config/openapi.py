"""The hub's OpenAPI document, every schema named after the app that owns it: ``table.SettingsOut``.

django-ninja writes the schemas of every route into one ``components/schemas`` by class name, and a second class with
a name already taken replaces the first: two apps' ``SettingsOut`` would be one, shown on the routes of both.

Each call says what its operation is for (``base.operation_description``), then how it is called and the tasks of the
WORKBOOKs it takes part in (``base.operation_call``), and shows the example its input declares. For programs, the same
under ``x-call`` and ``x-workbook`` (``base.workbook_tasks``).
"""

from django.apps import apps
from live.operations import registry
from ninja import NinjaAPI
from ninja.openapi.schema import OpenAPISchema
from ninja.schema import NinjaGenerateJsonSchema
from pydantic.json_schema import CoreModeRef, DefsRef, JsonSchemaValue
from pydantic_core import CoreSchema

from base import operation_call, workbook_tasks
from base.operation_description import description_of
from base.written_as import WRITTEN_AS


def schema_owner(path: str) -> str:
    """The label of the app a class's dotted path is in or, outside every app, its top package (``pydantic``)."""
    config = apps.get_containing_app_config(path)
    return config.label if config else path.split(".")[0]


class OwnerNamedJsonSchema(NinjaGenerateJsonSchema):
    """ninja's JSON schema, whose definitions are named ``<owner>.<class>``."""

    def get_defs_ref(self, core_mode_ref: CoreModeRef) -> DefsRef:
        defs_ref = super().get_defs_ref(core_mode_ref)
        owner = schema_owner(core_mode_ref[0].split(":")[0])
        # pydantic picks the first of these choices that no other class of the same schema takes: the first two are
        # the class's bare name and that name with its mode; the rest spell out its module and stay as they are.
        choices = self._prioritized_defsref_choices[defs_ref]
        choices[:2] = [DefsRef(f"{owner}.{choice}") for choice in choices[:2]]
        return defs_ref

    def generate_inner(self, schema: CoreSchema) -> JsonSchemaValue:
        return super().generate_inner(schema.get("metadata", {}).get(WRITTEN_AS) or schema)

    def model_schema(self, schema: CoreSchema) -> JsonSchemaValue:
        said = super().model_schema(schema)
        return said | {"nulls_left_out": True} if getattr(schema["cls"], "nulls_left_out", False) else said


class _OwnerNamedModel:
    """One of the models ninja builds for a route, its JSON schema written by ``OwnerNamedJsonSchema``."""

    def __init__(self, model) -> None:
        self.model = model

    def __getattr__(self, name: str):
        return getattr(self.model, name)

    def model_json_schema(self, **options) -> dict:
        return self.model.model_json_schema(**{**options, "schema_generator": OwnerNamedJsonSchema})


def _example_of_its_input(model) -> dict:
    """The first example of each schema a route takes its parameters from, all in one."""
    schema = _OwnerNamedModel(model).model_json_schema()
    shown: dict = {}
    for taken in schema.get("properties", {}).values():
        if "$ref" in taken:
            shown |= next(iter(schema["$defs"][taken["$ref"].rsplit("/", 1)[-1]].get("examples", [])), {})
    return shown


class OwnerNamedOpenAPISchema(OpenAPISchema):
    """ninja's OpenAPI document, the schemas of its routes written by ``OwnerNamedJsonSchema``."""

    def get_paths(self) -> dict:
        paths = super().get_paths()
        for path, calls in paths.items():
            for method, details in calls.items():
                if op := registry.get(details["operationId"]):
                    said = operation_call.described(
                        details.get("description", ""), op, method, path, details["x-workbook"]
                    )
                    # ninja gives every method of a route the same details.
                    calls[method] = details | {"description": said, "x-call": operation_call.call_of(op.name)}
        return paths

    def operation_details(self, operation) -> dict:
        details = super().operation_details(operation)
        op = registry.get(details["operationId"])
        if op and "description" not in details and (said := description_of(op)):
            details["description"] = said
        if op:
            details["x-workbook"] = workbook_tasks.tasks_of(op.name)
        return details

    def _extract_parameters(self, model) -> list:
        parameters = super()._extract_parameters(_OwnerNamedModel(model))
        shown = _example_of_its_input(model)
        for one in parameters:
            # OpenAPI takes one ``example`` of a parameter, or a map of named ``examples``: never JSON Schema's list.
            examples = one.pop("examples", None)
            if one["name"] in shown:
                one["example"] = shown[one["name"]]
            elif examples:
                one["example"] = examples[0]
        return parameters

    def _create_schema_from_model(self, model, *args, **kwargs) -> tuple:
        return super()._create_schema_from_model(_OwnerNamedModel(model), *args, **kwargs)


class OwnerNamedNinjaAPI(NinjaAPI):
    """A NinjaAPI whose OpenAPI document names every schema after the app that owns it."""

    def get_openapi_schema(self, *, path_prefix: str | None = None, path_params: dict | None = None) -> OpenAPISchema:
        if path_prefix is None:
            path_prefix = self.get_root_path(path_params or {})
        return OwnerNamedOpenAPISchema(self, path_prefix)
