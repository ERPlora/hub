"""The form of an operation as a screen paints it (``base.operation_form``): each datum it takes, in the order its model
declares them, with its label in the person's language, its control and the rules the server judges it by."""

import datetime as dt
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

import pytest
from django.utils import translation
from django.utils.translation import gettext_noop
from live.errors import NotFound
from live.operations import get
from pydantic import BaseModel, Field, StringConstraints

from base.operation_form import form_fields, form_of
from base.schemas.assistant import names
from base.schemas.operations import OperationFormOut


class Line(BaseModel):
    text: str


class Sent(BaseModel):
    name: Annotated[str, StringConstraints(min_length=1, max_length=120)] = Field(examples=[gettext_noop("Name")])
    note: str = Field("", max_length=1000)
    seats: int = Field(2, ge=1, le=20)
    rate: Decimal = Field(ge=0, le=100, max_digits=5, decimal_places=2)
    day: dt.date | None = None
    opens: dt.time | None = None
    starts: dt.datetime | None = None
    status: Literal["open", "closed"] = "open"
    active: bool = True
    lines: list[Line] = []
    address: Line | None = None
    internal: str = Field("", json_schema_extra={"form": False})
    attempt: str = Field("", json_schema_extra={"attempt_key": True})


class Guest(BaseModel):
    email: str = Field("", max_length=254, json_schema_extra={"format": "email"})
    phone: str | None = Field(None, max_length=60, json_schema_extra={"format": "phone"})
    notes: str = Field("", max_length=10000)
    deposit: int = Field(0, ge=0, json_schema_extra={"money": True})
    group: UUID | None = Field(None, json_schema_extra=names("customer.group.detail"))
    category: str | None = Field(None, json_schema_extra=names("tax.category.get", by="key", name=("label",)))
    unlisted: UUID | None = Field(None, json_schema_extra=names("nothing.thing.get"))
    seats: int | None = Field(None, json_schema_extra={"hint": gettext_noop("Name")})


def fields(language: str = "en", model: type[BaseModel] = Sent) -> dict[str, dict]:
    with translation.override(language):
        return {field["name"]: field for field in form_fields(get("reservation.reservation.create"), model.model_json_schema())}


def test_each_datum_comes_in_the_order_its_model_declares_it_and_what_no_form_shows_is_left_out():
    assert list(fields()) == ["name", "note", "seats", "rate", "day", "opens", "starts", "status", "active"]


def test_each_datum_is_typed_with_the_control_of_its_kind():
    kinds = {name: field["kind"] for name, field in fields().items()}
    assert kinds == {
        "name": "text",
        "note": "text",
        "seats": "integer",
        "rate": "number",
        "day": "date",
        "opens": "time",
        "starts": "datetime",
        "status": "choice",
        "active": "switch",
    }


def test_a_datum_says_whether_it_is_required_and_the_limits_the_server_judges_it_by():
    said = fields()
    assert [name for name, field in said.items() if field["required"]] == ["name", "rate"]
    assert (said["name"]["min_length"], said["name"]["max_length"]) == (1, 120)
    assert (said["note"]["min_length"], said["note"]["max_length"]) == (None, 1000)
    assert (said["seats"]["minimum"], said["seats"]["maximum"]) == (1, 20)
    assert (said["rate"]["minimum"], said["rate"]["maximum"]) == (0, 100)
    assert said["day"]["max_length"] is None


def test_a_datum_keeps_its_default_and_a_closed_list_its_values_in_order():
    said = fields()
    assert [said[name]["default"] for name in ("note", "seats", "status", "active", "day")] == ["", 2, "open", True, None]
    assert [option["value"] for option in said["status"]["options"]] == ["open", "closed"]
    assert said["name"]["options"] == []


def test_the_example_of_a_datum_is_its_placeholder_in_the_person_s_language():
    assert fields("en")["name"]["placeholder"] == "Name"
    assert fields("es")["name"]["placeholder"] == "Nombre"
    assert fields()["note"]["placeholder"] == ""


def test_a_datum_is_named_as_the_screens_name_it_in_the_person_s_language():
    assert fields("es")["day"]["label"] != "Day"


def test_an_email_and_a_phone_are_typed_as_such_and_a_phone_says_how_it_is_read():
    english, spanish = fields("en", Guest), fields("es", Guest)
    assert (english["email"]["kind"], english["phone"]["kind"]) == ("email", "phone")
    assert english["phone"]["hint"] == (
        "With no prefix it is read as a number of this business's country; for another one, write its prefix (+44…)."
    )
    assert spanish["phone"]["hint"] == "Sin prefijo se lee como un número del país del negocio; si es de otro, escribe su prefijo (+44…)."
    assert english["email"]["hint"] == ""


def test_a_datum_says_the_hint_its_schema_gives_it_in_the_person_s_language():
    assert fields("en", Guest)["seats"]["hint"] == "Name"
    assert fields("es", Guest)["seats"]["hint"] == "Nombre"
    assert fields("en", Guest)["deposit"]["hint"] == ""


def test_a_text_its_model_keeps_as_a_long_text_is_typed_in_several_lines():
    assert fields(model=Guest)["notes"]["kind"] == "textarea"
    assert fields()["note"]["kind"] == "text"


def test_an_amount_is_typed_as_money():
    assert fields(model=Guest)["deposit"]["kind"] == "money"


def test_a_datum_that_names_a_record_is_searched_among_the_records_of_its_list():
    said = fields(model=Guest)
    assert (said["group"]["kind"], said["group"]["search"]) == (
        "reference",
        {"read": "customer.group.list", "value": "id", "label": "name"},
    )
    assert said["category"]["search"] == {"read": "tax.category.list", "value": "key", "label": "display_name"}
    assert (said["unlisted"]["kind"], said["unlisted"]["search"]) == ("text", None)
    assert fields()["name"]["search"] is None


def test_the_form_of_an_operation_is_its_input_and_answers_as_the_read_declares():
    with translation.override("en"):
        form = form_of("tax.alias.create")
    assert form["operation"] == "tax.alias.create"
    assert [field["name"] for field in form["fields"]] == ["alias", "tax_category_key", "source"]
    OperationFormOut.model_validate(form)


def test_the_form_is_told_in_the_active_language():
    with translation.override("en"):
        english = form_of("tax.alias.create")
    with translation.override("es"):
        spanish = form_of("tax.alias.create")
    assert [field["label"] for field in english["fields"]] == ["Alias", "Category", "Source"]
    assert [field["label"] for field in spanish["fields"]] == ["Alias", "Categoría", "Origen"]


def test_an_operation_that_does_not_exist_has_no_form():
    with pytest.raises(NotFound) as missing:
        form_of("nothing.at.all")
    assert missing.value.code == "base.operation_missing"
