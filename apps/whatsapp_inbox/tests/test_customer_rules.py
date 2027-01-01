"""What the agent may do in a conversation with a customer (``apps.whatsapp_inbox.customer_rules``): each operation with
the data it takes and tells, the customer put in by the server."""

import json

import pytest
from live.assistant import SCREEN_NAMES
from live.operations import registry

from apps.agent import acting
from apps.whatsapp_inbox import customer_rules as rules

CARD = "0190a3b4-0000-7000-8000-000000000001"
OTHER = "0190a3b4-0000-7000-8000-000000000002"
WHO = rules.Who(phone="+34600111222", card=CARD)


def refused(name: str, sent: dict, who: rules.Who = WHO) -> str:
    with pytest.raises(rules.Refused) as error:
        rules.filled(name, sent, who)
    return json.loads(error.value.content)["error"]["code"]


@pytest.mark.parametrize("name", rules.RULES)
def test_every_operation_is_one_the_agent_may_run_and_names_real_data(name):
    rule, op = rules.RULES[name], registry[name]
    assert acting.can(name)
    assert {*rule.takes, *rule.pinned} <= set(op.input.model_fields)
    assert op.app_label == rule.app


def test_nothing_that_charges_invoices_or_reads_the_customers_is_among_them():
    assert not [name for name in rules.RULES if name.split(".")[0] in ("sale", "invoice", "verifactu", "customer")]
    assert "sales_order.order.deliver" not in rules.RULES


def test_the_customer_is_put_in_whatever_the_model_sends():
    sent = {"upcoming": True}
    assert rules.filled("appointment.appointment.list_for_customer", sent, WHO) == {"upcoming": True, "customer_id": CARD}
    assert rules.filled("reservation.reservation.list", {}, WHO) == {"guest_phone": "+34600111222"}


def test_the_card_of_somebody_else_is_refused():
    assert refused("sales_order.order.usual", {"customer_id": OTHER}) == "whatsapp_inbox.only_this_customer"
    assert refused("reservation.reservation.list", {"guest_phone": "+34699999999"}) == "whatsapp_inbox.only_this_customer"


def test_a_datum_it_does_not_take_is_refused_by_its_name():
    assert refused("reservation.reservation.list", {"guest_name": "Marta"}) == "whatsapp_inbox.datum_not_taken"
    assert refused("appointment.appointment.list_for_customer", {"customer": "Marta"}) == "whatsapp_inbox.datum_not_taken"


def test_the_discount_of_a_line_is_never_the_model_s():
    line = {"product_id": OTHER, "boxes": 1, "discount": 100}
    assert refused("sales_order.order.create", {"lines": [line]}) == "whatsapp_inbox.datum_not_taken"


def test_without_a_card_what_is_theirs_cannot_be_asked():
    nobody = rules.Who(phone="+34600111222", card=None)
    assert refused("sales_order.order.usual", {}, nobody) == "whatsapp_inbox.no_card"
    assert rules.filled("reservation.reservation.list", {}, nobody) == {"guest_phone": "+34600111222"}


def test_what_the_server_puts_in_is_not_told_nor_is_the_discount():
    schema = {
        "properties": {name: {} for name in ("customer_id", "lines", "delivery_date", "note", "attempt_key")},
        "required": ["customer_id", "lines"],
        "$defs": {"LineIn": {"properties": {"product_id": {}, "boxes": {}, "discount": {}}}},
    }
    told = rules.contract("sales_order.order.create", {"kind": "command", "description": "Save it.", "input": schema, "output": {}})
    assert set(told["input"]["properties"]) == {"lines", "delivery_date", "note", rules.THEIR_YES}
    assert told["input"]["required"] == ["lines"]
    assert set(told["input"]["$defs"]["LineIn"]["properties"]) == {"product_id", "boxes"}
    assert "output" not in told and "Save it." in told["description"]


def test_a_result_keeps_only_what_a_customer_may_know():
    told = {
        "rows": [{"id": "1", "service_names": "Corte", "internal_notes": "debe dinero", "customer_name": "Ana"}],
        "total": 1,
        SCREEN_NAMES: {"rows.status": {"pending": "Pendiente"}, "rows.sale_id": {"9": "Venta 9"}},
    }
    kept = json.loads(rules.told("appointment.appointment.list_for_customer", json.dumps(told)))
    assert kept == {
        "rows": [{"id": "1", "service_names": "Corte"}],
        "total": 1,
        SCREEN_NAMES: {"rows.status": {"pending": "Pendiente"}},
    }


def test_how_full_the_restaurant_is_stays_inside():
    day = {"date": "2030-03-05", "covers": 40, "slots": [{"start_time": "21:00", "full": False, "covers": 12, "reserved": 3}]}
    assert json.loads(rules.told("reservation.availability.day", json.dumps(day))) == {
        "date": "2030-03-05",
        "slots": [{"start_time": "21:00", "full": False}],
    }


def test_only_the_apps_that_are_on_give_it_operations():
    assert set(rules.offered({"reservation"})) == {name for name in rules.RULES if name.startswith("reservation.")}
    assert rules.offered(set()) == []
