"""How the screens say each datum an operation takes (``base.operation_words``), for the card of a write."""

from enum import StrEnum
from typing import Literal

import pytest
from django.utils import translation
from live.errors import NotFound
from live.operations import get, registry
from pydantic import BaseModel, Field, SecretStr

from base.operation_words import datum_words, risk_of, words_of
from base.schemas.operations import OperationWordsOut


def spanish(operation: str) -> dict:
    with translation.override("es"):
        return words_of(operation)


def test_a_price_is_money_and_a_category_is_a_record_read_by_its_id():
    words = spanish("inventory.product.create")
    assert (words["price"]["label"], words["price"]["money"]) == ("Precio", True)
    assert words["category_ids"]["label"] == "Categorías"
    assert words["category_ids"]["refers"] == {"read": "inventory.category.get", "param": "id", "name": ["name"], "within": []}
    assert words["tax_category_key"]["refers"]["param"] == "key"
    assert words["product_type"]["options"]["physical"] not in ("", "physical")


def test_a_day_of_the_week_and_a_source_have_the_names_of_their_options():
    assert spanish("reservation.time_slot.create")["day_of_week"]["options"]["1"] == "Martes"
    assert spanish("reservation.reservation.create")["source"]["options"]["phone"] == "Teléfono"


def test_the_words_are_in_the_active_language():
    with translation.override("en"):
        words = words_of("reservation.time_slot.create")
    assert words["day_of_week"]["options"]["1"] == "Tuesday"


def test_the_data_of_each_line_of_a_list_have_their_words():
    services = spanish("appointment.appointment.create")["services"]
    assert services["fields"]["service_id"]["refers"]["read"] == "service.service.get"


def test_a_record_with_a_currency_of_its_own_says_where_it_is_read():
    currency = spanish("pricing.price_item.update")["id"]["currency"]
    assert currency == {"read": "pricing.price_item.get", "param": "id", "code": "currency"}


def test_the_words_of_every_operation_are_as_the_read_answers_them():
    for name in list(registry):
        OperationWordsOut.model_validate({"risk": risk_of(name), "fields": words_of(name)})


def test_an_operation_that_does_not_exist_is_not_found():
    with pytest.raises(NotFound):
        words_of("reservation.nothing.create")


class Size(StrEnum):
    BIG = "big"


class Leaf(BaseModel):
    pin: SecretStr
    weight: float | None = None
    parent: Leaf | None = None


class Data(BaseModel):
    leaf: Leaf | None = None
    leaves: list[Leaf] = []
    size: Size | Literal["other"] = "other"
    currency: str = Field("", json_schema_extra={"currency": True})


def test_optional_nested_and_recursive_data_are_told_and_end():
    words = datum_words(get("reservation.reservation.create"), Data.model_json_schema())
    assert words["leaf"]["fields"]["pin"]["secret"] is True
    assert words["leaves"]["fields"]["weight"]["number"] is True
    assert words["currency"]["currency"] == {"read": "", "param": "", "code": ""}
    # An option nobody named is not told: the card says it as it is sent.
    assert words["size"]["options"] == {}
