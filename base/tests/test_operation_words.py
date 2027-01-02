"""How the screens say each datum an operation takes (``base.operation_words``), for the card of a write."""

from enum import StrEnum
from typing import Literal

import pytest
from django.utils import translation
from live.errors import NotFound
from live.operations import get, registry
from pydantic import BaseModel, Field, SecretStr

from base.operation_words import (
    ANSWER_DEPTH,
    answer_marks,
    answered_marks,
    answered_names,
    datum_words,
    record_read,
    risk_of,
    shapes,
    words_of,
)
from base.schemas.operations import OperationWordsOut
from base.weekdays import IsoWeekday, Weekday, numbering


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
        answered = {"answer": answered_marks(name), "names": answered_names(name), "money": {"currency": "EUR", "decimals": 2}}
        OperationWordsOut.model_validate({"risk": risk_of(name), "fields": words_of(name)} | answered)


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


class Week(BaseModel):
    weekday: Weekday | None = None
    iso: IsoWeekday = 1


@pytest.mark.parametrize(("language", "monday", "sunday"), [("es", "Lunes", "Domingo"), ("en", "Monday", "Sunday")])
def test_a_day_of_the_week_no_field_of_its_app_names_is_said_by_its_name(language, monday, sunday):
    """A weekly automation said «Día de la semana: 0»: a day its app keeps in no field of its models had no name."""
    with translation.override(language):
        words = datum_words(get("reservation.reservation.create"), Week.model_json_schema())
    assert (words["weekday"]["options"]["0"], words["weekday"]["options"]["6"]) == (monday, sunday)
    assert (words["iso"]["options"]["1"], words["iso"]["options"]["7"]) == (monday, sunday)


# ── What an answer carries that its number alone does not say ────────────────────────────────────────────────────


def test_an_answer_says_where_its_amounts_and_its_days_of_the_week_are_through_its_lists():
    assert answered_marks("service.service.list")["rows.price"] == "money"
    assert answered_marks("appointment.recurring.list")["rows.day_of_week"] == "weekday"
    assert answered_marks("schedule.settings.get") == {"week_starts_on": "iso_weekday"}


def test_the_revenue_of_a_period_tells_its_sum_as_an_amount_as_well_as_its_parts():
    """Asked for last year's revenue, the assistant once said 6,07 € for 606,91 € while its two parts came out right."""
    marks = answered_marks("invoice.invoice.revenue")
    summed = ("base", "tax", "total", "invoice_base", "ticket_base", "previous.base")
    assert {path: marks.get(path) for path in summed} == dict.fromkeys(summed, "money")


@pytest.mark.parametrize(
    ("language", "first", "walk_in"), [("es", "1ª compra", "En el local"), ("en", "1st purchase", "Walk-in")]
)
def test_an_answer_says_the_name_its_screens_give_each_code_of_a_closed_list_through_its_lists(language, first, walk_in):
    """The assistant of the browser said «la etapa «lead» y origen «walk-in»» of a customer the list calls «Contacto»:
    it read each code as the API writes it."""
    with translation.override(language):
        names = answered_names("customer.customer.list")
    assert (names["rows.lifecycle_stage"]["first_purchase"], names["rows.source"]["walk_in"]) == (first, walk_in)
    if language == "es":
        assert names["rows.lifecycle_stage"]["lead"] == "Contacto"


def test_the_state_of_a_printer_is_named_as_the_column_of_its_list_says_it():
    with translation.override("es"):
        assert answered_names("printing.printer.list")["rows.state"]["waiting"] == "Esperando"


def test_the_values_under_the_open_keys_of_an_object_are_named_at_the_object():
    """What an API key may do in each app: each app is a key of its own, and the actions under it are named the same."""
    with translation.override("es"):
        assert answered_names("base.api_key.detail")["scopes{}"]["delete"] == "Borrar"


def test_an_answer_leaves_out_a_name_that_only_capitalizes_its_code_and_the_days_of_the_week():
    names = answered_names("reservation.time_slot.list")
    assert all(name.casefold() != code.casefold() for codes in names.values() for code, name in codes.items())
    assert "rows.day_of_week" not in names


def test_an_answer_with_nothing_to_say_has_no_marks():
    assert answered_marks("base.operation.index") == {}


def test_an_operation_that_does_not_exist_has_no_answer():
    with pytest.raises(NotFound):
        answered_marks("reservation.nothing.create")


def _marked(node: object, found: list[dict]) -> list[dict]:
    """Every schema at any depth of ``node`` that is an amount or a day of the week."""
    if isinstance(node, dict):
        if node.get("money") is True or numbering(node):
            found.append(node)
        for inner in node.values():
            _marked(inner, found)
    elif isinstance(node, list):
        for inner in node:
            _marked(inner, found)
    return found


@pytest.mark.parametrize("wrapped", [
    lambda one: one,
    lambda one: {"anyOf": [one, {"type": "null"}]},
    lambda one: {"type": "array", "items": one},
    lambda one: {"$ref": "#/$defs/One"},
])
def test_an_amount_is_found_however_its_schema_writes_it(wrapped):
    price = {"type": "integer", "money": True}
    schema = {"$defs": {"One": price}, "properties": {"line": {"type": "object", "properties": {"price": wrapped(price)}}}}
    assert answer_marks(schema) == {"line.price": "money"}


def test_a_schema_that_holds_itself_ends():
    schema = {"$defs": {"Node": {"type": "object", "properties": {
        "total": {"type": "integer", "money": True}, "inner": {"$ref": "#/$defs/Node"},
    }}}, "$ref": "#/$defs/Node"}
    assert len(answer_marks(schema)) == ANSWER_DEPTH


def test_every_answer_with_an_amount_or_a_day_of_the_week_says_where():
    silent = {
        name for name, op in registry.items()
        if _marked(op.output.model_json_schema(), []) and not answered_marks(name)
    }
    assert silent == set()


def test_the_card_of_every_write_knows_each_amount_it_is_sent():
    """An amount its words do not name as one is painted as the bare figure, in cents."""
    unsaid = {
        op.name: missing for op in registry.values()
        if op.kind == "command" and (missing := _amounts_unsaid(answer_marks(op.input.model_json_schema()), words_of(op.name)))
    }
    assert unsaid == {}


def _amounts_unsaid(marks: dict[str, str], words: dict[str, dict]) -> list[str]:
    unsaid = []
    for path in (path for path, mark in marks.items() if mark == "money"):
        *objects, amount = path.split(".")
        fields = words
        for name in objects:
            fields = fields.get(name, {}).get("fields", {})
        if not fields.get(amount, {}).get("money"):
            unsaid.append(path)
    return unsaid


def test_no_mark_falls_on_what_may_be_another_thing():
    """A path says one thing for every branch of a union: one that is an amount in a branch and a count in another
    would tell the count as money."""
    mixed = {name: paths for name, op in registry.items() if (paths := _mixed(op.output.model_json_schema()))}
    assert mixed == {}


def _mixed(schema: dict) -> list[str]:
    marks = answer_marks(schema)
    defs = schema.get("$defs", {})
    found = []

    def walk(prop: dict, path: tuple[str, ...]) -> None:
        for shape in shapes(prop, defs):
            if shape.get("type") in ("integer", "number") and ".".join(path) in marks and not (
                shape.get("money") is True or numbering(shape)
            ):
                found.append(".".join(path))
            if len(path) < ANSWER_DEPTH:
                for name, inner in shape.get("properties", {}).items():
                    walk(inner, (*path, name))

    walk(schema, ())
    return found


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
