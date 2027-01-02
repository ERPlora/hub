"""Output schemas of the task app: every field says what it is, as the OpenAPI and the operations' catalogue show it."""

import pytest

from apps.task import schemas
from apps.task.schemas import outputs

OUTPUTS = (
    "TaskOut",
    "TaskPage",
    "CommentOut",
    "CommentPage",
    "ProjectOut",
    "ProjectPage",
    "DeletedOut",
    "ReleasedOut",
)


@pytest.mark.parametrize("name", OUTPUTS)
def test_every_output_field_says_what_it_is(name):
    fields = getattr(outputs, name).model_fields
    assert [field for field, info in fields.items() if not info.description] == []


@pytest.mark.parametrize("name", OUTPUTS)
def test_the_schemas_package_still_offers_each_output(name):
    assert getattr(schemas, name) is getattr(outputs, name)
