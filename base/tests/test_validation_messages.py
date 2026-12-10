"""A refusal of an operation's input, said as the person reads it: in their language, each datum by the name its
screens give it, never pydantic's English message nor the datum's code (``qty: Input should be a valid decimal``)."""

from types import SimpleNamespace

import pydantic
import pytest
from django.utils import translation
from live.operations import get
from ninja import Schema

from base.validation_messages import refused_datum, refused_fields


def refusal(operation: str, /, **data):
    """The operation ``operation`` and what its input refuses of ``data``."""
    op = get(operation)
    with pytest.raises(pydantic.ValidationError) as caught:
        op.input(**data)
    return op, caught.value


@pytest.mark.parametrize(
    ("language", "said"),
    [("es", "Cantidad: Introduce un número."), ("en", "Quantity: Enter a number.")],
)
def test_the_datum_refused_is_named_as_its_screens_name_it_and_why_in_the_person_s_language(language, said):
    op, invalid = refusal("demo.item.add_line", called="Mesa 4", text="Caña", qty="abc")

    with translation.override(language):
        assert refused_datum(op, invalid) == said


def test_a_datum_whose_schema_names_it_is_said_by_that_name():
    op, invalid = refusal("demo.item.add_line", id="mesa-4", text="Caña", qty="1")

    with translation.override("es"):
        assert refused_datum(op, invalid) == "Elemento: Introduce un UUID válido."


def test_only_the_first_datum_refused_is_said():
    op, invalid = refusal("demo.item.add_line", called="Mesa 4", text="", qty="0")

    with translation.override("es"):
        assert refused_datum(op, invalid) == "Texto: Este campo es obligatorio."


class Range(Schema):
    low: int
    high: int

    @pydantic.model_validator(mode="after")
    def _rising(self):
        if self.low > self.high:
            raise ValueError("The lowest cannot be above the highest.")
        return self


def test_a_refusal_of_the_input_as_a_whole_is_its_reason_alone():
    op = SimpleNamespace(app_label="demo", name="demo.item.create", input=Range)
    with pytest.raises(pydantic.ValidationError) as caught:
        Range(low=5, high=1)

    assert refused_datum(op, caught.value) == "The lowest cannot be above the highest."


def test_each_datum_refused_is_said_under_its_path_in_the_person_s_language():
    _, invalid = refusal("demo.item.add_line", called="Mesa 4", text="", qty="abc")

    with translation.override("es"):
        assert refused_fields(invalid) == {"text": "Este campo es obligatorio.", "qty": "Introduce un número."}


def test_a_refusal_of_the_input_as_a_whole_is_said_under_all():
    with pytest.raises(pydantic.ValidationError) as caught:
        Range(low=5, high=1)

    assert refused_fields(caught.value) == {"__all__": "The lowest cannot be above the highest."}
