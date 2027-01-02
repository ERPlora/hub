"""Data that go out untouched and say, in the API's document alone, the shape they are written with (``base.written_as``)."""

from typing import Annotated, Any, ClassVar, Literal

from ninja import Schema

from base.written_as import WrittenAs
from config.openapi import OwnerNamedJsonSchema


class StepOut(Schema):
    nulls_left_out: ClassVar[bool] = True

    id: str
    note: str | None = None


class ListOut(Schema):
    steps: list[Annotated[dict[str, Any], WrittenAs(StepOut)]]
    op: Annotated[str, WrittenAs(Literal["eq", "gt"])]


def test_the_api_s_document_says_the_shape_and_that_the_empty_data_are_left_out():
    said = ListOut.model_json_schema(mode="serialization", schema_generator=OwnerNamedJsonSchema)
    assert said["properties"]["steps"]["items"] == {"$ref": "#/$defs/base.StepOut"}
    step = said["$defs"]["base.StepOut"]
    assert list(step["properties"]) == ["id", "note"]
    assert step["nulls_left_out"] is True
    assert said["properties"]["op"]["enum"] == ["eq", "gt"]


def test_what_the_assistant_reads_of_them_stays_open():
    said = ListOut.model_json_schema(mode="serialization")["properties"]
    assert said["steps"]["items"] == {"type": "object", "additionalProperties": True}
    assert said["op"]["type"] == "string" and "enum" not in said["op"]
    assert "nulls_left_out" not in StepOut.model_json_schema()


def test_they_come_as_they_are_kept():
    kept = {"steps": [{"id": "s1", "of_before": 1}], "op": "older"}
    assert ListOut.model_validate(kept).model_dump(mode="json") == kept
