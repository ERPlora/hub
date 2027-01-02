"""The card of the assistant of the browser says what a write of custom fields touches as the screens do: the records a
new field is of by their name («Clientes», never «customer.customer») and a yes or no field's value in words («Sí»,
never «true»), by the reads it asks through the name of a datum (``base.operation.name``)."""

import json

import pytest
from live.operations import get

from apps.customer.models import Customer
from base.models.custom_fields import CustomField
from base.operation_words import record_read
from base.permissions import VIEW_HOME

from apps.customer.tests.conftest import HUB_DB, ctx_for, custom_field, in_business_a

__all__ = ["in_business_a"]

pytestmark = HUB_DB

UPDATE = "customer.customer.update"


def ask(name: str, language: str = "es", **data):
    op = get(name)
    return op(ctx_for(language=language), op.input.model_validate(data)).model_dump()


@pytest.mark.parametrize(("language", "label"), [("es", "Clientes"), ("en", "Customers")])
def test_the_records_of_a_new_field_are_named_as_their_screen_names_them(language, label):
    """A new field said «En: customer.customer»."""
    assert ask("base.record_field.entity", language, entity="customer.customer") == {"entity": "customer.customer", "label": label}


def test_records_the_business_does_not_have_have_no_name():
    assert ask("base.record_field.entity", entity="nothing.here")["label"] is None


def test_records_the_role_of_the_person_does_not_see_have_no_name():
    """The fields of the staff ask for a permission of their own: without it, the read does not say those records exist."""
    op = get("base.record_field.entity")
    asked = op.input.model_validate({"entity": "staff.member"})
    assert op(ctx_for(language="es"), asked).label == "Personal"
    assert op(ctx_for(permissions={VIEW_HOME}, language="es"), asked).label is None


def test_the_records_of_a_new_field_on_its_card_are_named_by_that_read():
    assert record_read("base.record_field.create", "entity")["read"] == "base.record_field.entity"


@pytest.mark.parametrize(("value", "said"), [("true", "Sí"), ("false", "No"), ("1", "Sí")])
def test_a_yes_or_no_value_is_said_in_words(value, said):
    """Setting a yes or no field said «Valor: true»: the card of the customer says «Sí»."""
    field = custom_field(name="Socio del club", field_type="boolean")
    assert ask("base.record_field.value", field_id=str(field.id), value=value) == {"label": said}


def test_a_value_the_screen_shows_as_written_has_no_words_of_its_own():
    """The card says it itself: a text as written, a day in the person's language."""
    field = custom_field(name="Preferencia", field_type="select", options=["Terraza", "Dentro"])
    assert ask("base.record_field.value", field_id=str(field.id), value="Terraza") == {"label": None}


def test_the_value_of_a_field_of_records_the_person_does_not_see_is_not_said():
    field = CustomField.objects.create(entity="staff.member", name="Carnet de conducir", field_type="boolean")
    op = get("base.record_field.value")
    asked = op.input.model_validate({"field_id": str(field.id), "value": "true"})
    assert op(ctx_for(language="es"), asked).label == "Sí"
    assert op(ctx_for(permissions={VIEW_HOME}, language="es"), asked).label is None


def test_the_value_of_a_field_on_its_card_is_read_with_its_field():
    refers = record_read(UPDATE, "field_values.value")
    assert (refers["read"], refers["within"]) == ("base.record_field.value", ["field_id"])


def test_the_card_names_the_value_through_the_read_of_the_name_of_a_datum():
    field = custom_field(name="Socio del club", field_type="boolean")
    Customer.objects.create(name="Lucía QA")
    asked = {"operation": UPDATE, "datum": "field_values.value", "value": "false", "beside": json.dumps({"field_id": str(field.id)})}
    assert ask("base.operation.name", **asked)["name"] == "No"
