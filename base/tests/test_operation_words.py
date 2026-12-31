"""How the screens say each datum an operation takes (``base.operation_words``), for the card of a write."""

from enum import StrEnum
from typing import Literal

import pytest
from django.utils import translation
from live.errors import NotFound
from live.operations import get, registry
from pydantic import BaseModel, Field, SecretStr

from base.operation_words import datum_words, record_read, risk_of, words_of
from base.schemas.operations import OperationWordsOut


def spanish(operation: str) -> dict:
    with translation.override("es"):
        return words_of(operation)


def test_a_price_is_money_and_a_category_is_a_record_read_by_its_id():
    words = spanish("inventory.product.create")
    assert (words["price"]["label"], words["price"]["money"]) == ("Precio", True)
    assert words["category_ids"]["label"] == "Categorías"
    assert words["category_ids"]["refers"] == {
        "read": "inventory.category.get", "param": "id", "name": ["name"], "within": [], "unless": []
    }
    assert words["tax_category_key"]["refers"]["param"] == "key"
    assert words["product_type"]["options"]["physical"] not in ("", "physical")


def test_a_day_of_the_week_and_a_source_have_the_names_of_their_options():
    assert spanish("reservation.time_slot.create")["day_of_week"]["options"]["1"] == "Martes"
    assert spanish("reservation.reservation.create")["source"]["options"]["phone"] == "Teléfono"


def test_a_record_another_datum_of_its_object_takes_instead_says_which():
    payment = spanish("sale.sale.complete")["payments"]["fields"]
    assert payment["method"]["refers"]["unless"] == ["method_id"]
    assert payment["method_id"]["refers"]["unless"] == []


def test_the_read_that_names_a_datum_is_found_by_its_path():
    assert record_read("sale.sale.complete", "payments.method")["read"] == "sale.payment_method.find"
    assert record_read("online_order.delivery_zone.delete", "id")["read"] == "online_order.delivery_zone.get"
    assert record_read("sale.sale.complete", "payments.amount") is None
    assert record_read("sale.sale.complete", "payments.amount.more") is None
    assert record_read("sale.sale.complete", "nothing") is None


def marked(fields: dict, path: str = "") -> list[tuple[str, dict]]:
    """The path of each datum of ``fields`` that names a record, at any depth, with the read that names it."""
    found = []
    for name, words in fields.items():
        at = f"{path}.{name}" if path else name
        found += [(at, words["refers"])] if words["refers"] else []
        found += marked(words["fields"], at)
    return found


def test_every_record_a_card_names_is_found_by_the_path_of_its_datum():
    named = [(name, path, refers) for name in sorted(registry) for path, refers in marked(words_of(name))]
    assert len(named) > 400
    assert [(name, path) for name, path, refers in named if record_read(name, path) != refers] == []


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
        OperationWordsOut.model_validate({"risk": risk_of(name), "fields": words_of(name), "money": {"currency": "EUR", "decimals": 2}})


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


class Keyed(BaseModel):
    client_line_id: str = Field(json_schema_extra={"attempt_key": True})
    order_version: int = Field(1, json_schema_extra={"system": True})
    params: dict = Field(default_factory=dict, json_schema_extra={"input_of": "operation"})
    operation: str = ""


class Sent(BaseModel):
    lines: list[Keyed] = []
    note: str = ""
    tools: list[Keyed] = Field(default_factory=list, json_schema_extra={"system": True})


def test_the_key_of_an_attempt_and_a_datum_of_the_system_are_hidden_at_any_depth():
    line = datum_words(get("sale.sale.complete"), Sent.model_json_schema())["lines"]["fields"]
    assert (line["client_line_id"]["hidden"], line["order_version"]["hidden"], line["operation"]["hidden"]) == (True, True, False)
    assert datum_words(get("sale.sale.complete"), Sent.model_json_schema())["tools"]["hidden"] is True


def test_an_object_said_with_the_words_of_the_operation_beside_it_says_which_datum_names_it():
    words = datum_words(get("sale.sale.complete"), Sent.model_json_schema())
    assert words["lines"]["fields"]["params"]["input_of"] == "operation"
    assert words["note"]["input_of"] is None


def test_the_version_of_a_check_a_charge_is_read_with_is_hidden():
    assert spanish("sale.sale.complete")["order_version"]["hidden"] is True


def test_a_value_its_datum_alone_can_take_has_the_name_its_screen_gives_it():
    """A step of an automation takes one kind each, and the editor names it («Do something»), not its code."""
    assert spanish("flow.flow.create")["steps"]["fields"]["kind"]["options"]["command"] == "Hacer algo"


def test_the_data_a_step_of_an_automation_sends_are_said_with_the_words_of_its_action():
    """A new automation said «Priority: high» inside its step: those are data of the action the step names."""
    step = spanish("flow.flow.create")["steps"]["fields"]
    assert (step["params"]["input_of"], step["kind"]["options"]["command"]) == ("operation", "Hacer algo")
