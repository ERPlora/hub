"""Every operation with a route says what it is for and shows an example of what it takes.

It is all the assistant and the agent have to choose an operation and to call it right, and what an integrator reads.
"""

import pytest
from live.operations import Operation
from ninja import Schema
from pydantic import ConfigDict, Field

from told_whole import LONG_PURPOSE, NO_DESCRIPTION, NO_EXAMPLE, PENDING, missing, refused, routed


def test_every_operation_of_an_app_off_the_list_is_told_whole():
    gaps = {op.name: missing(op) for op in routed() if op.app_label not in PENDING}
    assert {name: gap for name, gap in gaps.items() if gap} == {}


def test_the_list_has_only_apps_with_something_missing():
    assert {op.app_label for op in routed() if missing(op)} >= PENDING, "take out of PENDING the apps told whole"


def test_every_example_is_one_its_operation_takes():
    assert [why for op in routed() for why in refused(op)] == []


class ShownIn(Schema):
    model_config = ConfigDict(json_schema_extra={"examples": [{"name": "Lucía"}]})

    name: str = Field(max_length=20)


class FieldShownIn(Schema):
    name: str = Field(max_length=20, examples=["Lucía"])


class UnshownIn(Schema):
    name: str = Field(max_length=20)


class NothingIn(Schema):
    pass


class WrongIn(Schema):
    model_config = ConfigDict(json_schema_extra={"examples": [{"name": "Lucía", "surname": "Gil"}, {}]})

    name: str = Field(max_length=5, examples=["Lucía", "Montserrat"])


def declared(input: type[Schema], doc: str | None = "Renames a thing.") -> Operation:
    def fn(ctx, data):
        raise AssertionError("nothing runs here")

    fn.__doc__ = doc
    return Operation(
        name="demo.thing.rename", kind="command", permission="demo.edit", input=input, output=NothingIn,
        expose_api=False, ai=None, fn=fn,
    )


@pytest.mark.parametrize(
    ("op", "gaps"),
    [
        (declared(ShownIn), []),
        (declared(FieldShownIn), []),
        (declared(NothingIn), []),
        (declared(UnshownIn), [NO_EXAMPLE]),
        (declared(ShownIn, None), [NO_DESCRIPTION]),
        (declared(ShownIn, f"Renames {'x' * 160}. Once."), [LONG_PURPOSE]),
    ],
)
def test_what_is_missing_of_an_operation_is_found(op, gaps):
    assert missing(op) == gaps


def test_an_example_the_operation_would_refuse_is_found():
    unknown, empty, too_long = refused(declared(WrongIn))
    assert "surname" in unknown
    assert "missing" in empty
    assert "string_too_long" in too_long
    assert refused(declared(ShownIn)) == refused(declared(FieldShownIn)) == []
