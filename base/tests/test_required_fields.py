"""A required field of any operation, left empty, says «This field is required.» (or its app's own words, raised by its
validator) in every form of the Hub: never the words of a length rule («Ensure this value has at least 1 item.»),
whatever the field takes (a text, a password, a list). Every operation's input is read, with the schemas nested in it."""

import typing

from django.utils import translation
from pydantic import BaseModel, ValidationError

from live.ninja import field_message
from live.operations import registry

REQUIRED = "This field is required."
EMPTY = {"string": "", "array": [], "object": {}}
AT_LEAST_ONE = ("minLength", "minItems", "minProperties")
#: The error types of a validator's own exception: its words are the app's.
OWN_WORDS = frozenset({"value_error", "assertion_error"})


def nested(model: type[BaseModel], seen: set[type[BaseModel]]) -> None:
    """``model`` and every schema its fields take, at any depth, into ``seen``."""
    if model in seen:
        return
    seen.add(model)
    for field in model.model_fields.values():
        for kind in kinds(field.annotation):
            if isinstance(kind, type) and issubclass(kind, BaseModel):
                nested(kind, seen)


def kinds(annotation: object) -> typing.Iterator[object]:
    yield annotation
    for argument in typing.get_args(annotation):
        yield from kinds(argument)


def emptied(model: type[BaseModel]) -> typing.Iterator[tuple[str, object]]:
    """Each field of ``model`` that asks for at least one character or item, with its empty value."""
    for name, field in model.model_json_schema()["properties"].items():
        for arm in field.get("anyOf", [field]):
            if arm.get("type") in EMPTY and any(arm.get(rule) == 1 for rule in AT_LEAST_ONE):
                yield name, EMPTY[arm["type"]]


def refusal_of(model: type[BaseModel], name: str, empty: object) -> dict | None:
    """The error ``model`` gives its field ``name`` when it comes ``empty``, if it gives one."""
    try:
        model.model_validate({name: empty})
    except ValidationError as refused:
        return next((error for error in refused.errors() if error["loc"] == (name,)), None)
    return None


def said_when_left_empty() -> dict[str, tuple[str, str]]:
    """The error type and the words of each such field when it comes empty, by ``<schema>.<field>``."""
    schemas: set[type[BaseModel]] = set()
    for operation in registry.values():
        nested(operation.input, schemas)
    said: dict[str, tuple[str, str]] = {}
    for model in schemas:
        for name, empty in emptied(model):
            error = refusal_of(model, name, empty)
            if error is not None:
                said[f"{model.__module__}.{model.__qualname__}.{name}"] = (error["type"], field_message(error))
    return said


def test_an_empty_required_field_says_it_is_required_in_every_operation():
    with translation.override("en"):
        said = said_when_left_empty()
    assert len(said) > 100, "too few required fields read: the check would pass on nothing"
    assert {field: message for field, (kind, message) in said.items() if message != REQUIRED and kind not in OWN_WORDS} == {}
