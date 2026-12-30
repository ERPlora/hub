"""A field that asks for a shape (a colour, a key, a slug) says which one when it is refused, with an example: never the
«Enter a valid value.» a pattern alone answers. The input of every operation is read, with the schemas nested in it; the
fields nobody types are listed with the reason why."""

import typing

import pytest
from django.utils import translation
from django.utils.translation import gettext_lazy
from live.ninja import FIELD_MESSAGES, field_message
from live.operations import registry
from pydantic import BaseModel, StringConstraints, TypeAdapter, ValidationError

from base.schemas.shapes import Colour, says_shape

from .test_required_fields import kinds, nested

#: No pattern of the Hub takes it: signs, a space and an accent.
OF_NO_SHAPE = "¿á ?"
MADE_BY_THE_SCREEN = "the screen makes it, one per attempt"
#: ``<app>.<field>`` of what nobody types in a field that would show the reason, and why. Each one is still generic: an
#: entry whose field got its own words, or left, comes out.
NOBODY_TYPES = {
    "base.fingerprint": "the server gives it with the request to approve",
    "base.folder": "the app that opens the image library says it",
    "base.name": "the open page names the tools it offers the assistant",
    "base.session_key": "erplora.com sends it",
    "cash_register.auto_close_time": "chosen from a list of hours",
    "cash_register.bills": "the count sends the face values of the currency",
    "cash_register.coins": "the count sends the face values of the currency",
    "customer.kind": "the app that writes the entry says it",
    "customer.purpose": "the card always sends the same one",
    "expense.currency": "read from the document, not typed",
    "expense.period": "chosen in the period picker",
    "flow.also": "the app that brings the automation says it",
    "flow.id": "the editor numbers the steps",
    "flow.name": "the Secrets box says in its own words how a secret is named",
    "flow.operation": "the action of a notice to wait, which an app's own automation brings and the editor does not show",
    "flow.pinned": "actions and data chosen from the catalogue",
    "flow.recipe": "chosen in the gallery",
    "flow.said": "the datum of that notice the assistant words, brought with it",
    "flow.time": "picked in the time wheel",
    "flow.tools": "chosen from the catalogue",
    "invoice.period": "chosen in the period picker",
    "kitchen.color": "chosen from a palette",
    "online_order.time": "picked from the times on offer",
    "printing.currency": "the app that prints says it",
    "redsys.return_path": "the page sends its own address",
    "website.accent": "ColorInput says how a colour is written, under the field",
    "website.closes": "picked in the time wheel",
    "website.opens": "picked in the time wheel",
    "website.primary": "ColorInput says how a colour is written, under the field",
    "whatsapp_inbox.from_": "WhatsApp sends it",
    "whatsapp_inbox.phone_number": "erplora.com sends it",
    "whatsapp_inbox.url": "WhatsApp sends it",
}
ATTEMPT_KEYS = frozenset({"attempt_key", "idempotency_key"})


def with_a_pattern(annotation: object) -> bool:
    return any(getattr(rule, "pattern", None) for rule in getattr(annotation, "__metadata__", ()))


def shaped_texts(model: type[BaseModel]) -> typing.Iterator[tuple[str, object]]:
    """Each field of ``model`` with the texts of a shape it takes: itself, an item of a list, a key of a mapping."""
    for name, field in model.model_fields.items():
        whole = typing.Annotated[field.annotation, *field.metadata] if field.metadata else field.annotation
        for kind in kinds(whole):
            if with_a_pattern(kind):
                yield name, kind


def of_its_length(annotation: object) -> str:
    """``OF_NO_SHAPE`` in a length the text takes: one out of range is refused before the pattern is read."""
    rules = getattr(annotation, "__metadata__", ())
    least = max((getattr(rule, "min_length", None) or 0 for rule in rules), default=0)
    text = OF_NO_SHAPE.ljust(least, "?")
    most = min((rule.max_length for rule in rules if getattr(rule, "max_length", None)), default=len(text))
    return text if len(text) <= most else "¿á"[:most]


def said_of(annotation: object, value: str | None = None) -> str:
    """What a person reads when the text is refused."""
    with pytest.raises(ValidationError) as refused:
        TypeAdapter(annotation).validate_python(of_its_length(annotation) if value is None else value)
    return field_message(refused.value.errors()[0])


def generic_fields(models: typing.Iterable[type[BaseModel]]) -> set[str]:
    """``<app>.<field>`` of every text of a shape whose refusal does not say the shape."""
    generic = str(FIELD_MESSAGES["string_pattern_mismatch"])
    found = set()
    for model in models:
        app = model.__module__.removeprefix("apps.").split(".")[0]
        found |= {f"{app}.{name}" for name, kind in shaped_texts(model) if said_of(kind) == generic}
    return {field for field in found if field.split(".")[1] not in ATTEMPT_KEYS}


def every_input() -> set[type[BaseModel]]:
    models: set[type[BaseModel]] = set()
    for operation in registry.values():
        nested(operation.input, models)
    return models


def test_a_field_a_person_types_says_the_shape_it_takes():
    with translation.override("en"):
        generic = generic_fields(every_input())
    assert sorted(generic - NOBODY_TYPES.keys()) == [], (
        "say the shape with base.schemas.shapes.says_shape, or say in NOBODY_TYPES why nobody types it"
    )
    assert sorted(NOBODY_TYPES.keys() - generic) == [], "no longer generic: take it out of NOBODY_TYPES"


Bare = typing.Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[a-z]+$")]
Worded = typing.Annotated[Bare, says_shape(gettext_lazy("Say it."))]


def test_the_check_sees_a_bare_pattern_wherever_it_hides():
    class Made(BaseModel):
        plain: Bare
        optional: Bare | None = None
        item: list[Bare] = []
        key: dict[Bare, int] = {}
        long: typing.Annotated[str, StringConstraints(min_length=8, pattern=r"^[a-z]+$")]
        short: typing.Annotated[str, StringConstraints(max_length=2, pattern=r"^[a-z]+$")]
        worded: Worded
        worded_key: dict[Worded, int] = {}

    with translation.override("en"):
        assert {field.split(".")[1] for field in generic_fields([Made])} == {
            "plain", "optional", "item", "key", "long", "short"
        }


def test_the_words_change_and_the_rule_does_not():
    adapter = TypeAdapter(Worded)
    assert adapter.validate_python(" abc ") == "abc"
    assert adapter.json_schema() == TypeAdapter(Bare).json_schema()
    assert said_of(Worded, "a b") == "Say it."


def test_another_rule_of_the_same_field_keeps_its_own_words():
    short = typing.Annotated[str, StringConstraints(max_length=2, pattern=r"^[a-z]+$"), says_shape(gettext_lazy("Say it."))]
    with translation.override("en"):
        assert said_of(short, "abc") == "Ensure this value has at most 2 characters."


@pytest.mark.parametrize(
    ("language", "words"),
    [
        ("en", "Write the colour as #RRGGBB (for example #6366f1)."),
        ("es", "Escribe el color como #RRGGBB (por ejemplo #6366f1)."),
    ],
)
def test_a_colour_says_how_it_is_written(language, words):
    assert [TypeAdapter(Colour).validate_python(value) for value in ("", " #AA3300 ", "#aa3300")] == ["", "#AA3300", "#aa3300"]
    with translation.override(language):
        assert [said_of(Colour, wrong) for wrong in ("azul", "#12345", "#abc", "AA3300")] == [words] * 4
