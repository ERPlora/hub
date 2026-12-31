"""Schemas of the custom fields a business adds to its customer cards."""

from apps.customer.schemas.custom_fields import FieldIn
from apps.customer.tests.test_schemas import messages


def test_a_select_field_needs_its_options_and_the_others_drop_them():
    field = FieldIn(
        name="Hair", field_type="select", options=[" Short ", "Long", "Short"]
    )
    assert field.options == ["Short", "Long"]
    assert FieldIn(name="Allergies", options=["x"]).options == []
    assert messages(FieldIn, name="Hair", field_type="select", options=[]) == [
        "Add at least one option."
    ]
