"""What an operation is for, in its own words (``base.operation_description``)."""

import pytest
from live.operations import Operation
from ninja import Schema

from base.operation_description import description_of


class DocumentedIn(Schema):
    """Rename a thing."""


class BareIn(Schema):
    pass


def declared(*, input: type[Schema], doc: str | None) -> Operation:
    def fn(ctx, data):
        raise AssertionError("a description runs no operation")

    fn.__doc__ = doc
    return Operation(
        name="demo.thing.rename", kind="command", permission="demo.edit", input=input, output=BareIn,
        expose_api=False, ai={"description": "For the assistant alone."}, fn=fn,
    )


@pytest.mark.parametrize(
    ("input", "doc", "said"),
    [
        (DocumentedIn, "Renames it.\n\n    Once.", "Renames it.\n\nOnce."),
        (DocumentedIn, None, "Rename a thing."),
        (BareIn, None, ""),
    ],
)
def test_it_is_the_docstring_of_its_function_else_the_one_of_its_input(input, doc, said):
    assert description_of(declared(input=input, doc=doc)) == said
