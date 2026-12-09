"""What a reading proposes: the one tool the assistant answers with, and its arguments checked one datum at a time, so a
datum that does not hold is left empty and the rest stay."""

import datetime as dt
import json
from decimal import Decimal

from apps.expense import proposal


def test_the_tool_takes_every_datum_of_the_form_and_any_may_be_empty():
    tool = proposal.TOOL
    assert (tool["type"], tool["name"]) == ("function", "record_expense")
    parameters = tool["parameters"]
    assert set(parameters["properties"]) == {
        "kind", "supplier_name", "supplier_tax_id", "number", "issue_date", "vat_breakdown", "withholding_rate",
        "withholding_amount", "total", "category", "paid", "due_date",
    }  # fmt: skip
    assert parameters.get("required", []) == []
    assert "empty" in proposal.INSTRUCTIONS


def test_amounts_in_euros_become_cents_and_dates_days():
    said = {
        "kind": "invoice",
        "supplier_name": " Iberdrola Clientes ",
        "supplier_tax_id": "A95758389",
        "number": "F-2026-12",
        "issue_date": "2026-03-14",
        "vat_breakdown": [{"base": 100, "rate": 21, "tax": 21}, {"base": "50.555", "rate": "10", "tax": 5.06}],
        "withholding_rate": 15,
        "withholding_amount": 15,
        "total": 141.62,
        "category": "supplies",
        "paid": False,
        "due_date": "2026-04-14",
    }
    assert proposal.parsed(json.dumps(said)).model_dump(exclude_none=True) == {
        "kind": "invoice",
        "supplier_name": "Iberdrola Clientes",
        "supplier_tax_id": "A95758389",
        "number": "F-2026-12",
        "issue_date": dt.date(2026, 3, 14),
        "vat_breakdown": [
            {"base": 10000, "rate": Decimal("21"), "tax": 2100},
            {"base": 5056, "rate": Decimal("10"), "tax": 506},
        ],
        "withholding_rate": Decimal("15"),
        "withholding_amount": 1500,
        "total": 14162,
        "category": "supplies",
        "paid": False,
        "due_date": dt.date(2026, 4, 14),
    }


def test_a_datum_that_does_not_hold_is_left_empty_and_the_rest_stay():
    said = {
        "supplier_name": "Bar Pepe",
        "issue_date": "2026-02-30",
        "category": "food",
        "withholding_rate": 150,
        "total": "twelve",
        "vat_breakdown": [{"base": 10, "rate": 10, "tax": 1}, {"base": 5, "rate": 300, "tax": 1}, "x"],
        "kind": "",
        "number": "",
    }
    assert proposal.parsed(json.dumps(said)).model_dump(exclude_none=True) == {
        "supplier_name": "Bar Pepe",
        "vat_breakdown": [{"base": 1000, "rate": Decimal("10"), "tax": 100}],
    }


def lines(said: dict) -> list[dict] | None:
    return proposal.parsed(json.dumps(said)).model_dump()["vat_breakdown"]


def test_an_invoice_read_without_vat_proposes_one_rate_at_zero_on_what_it_charges():
    said = {"kind": "invoice", "supplier_name": "Figma", "withholding_amount": 15, "total": 85}
    assert lines(said) == [{"base": 10000, "rate": Decimal("0"), "tax": 0}]
    assert lines({"total": 49.99, "vat_breakdown": []}) == [{"base": 4999, "rate": Decimal("0"), "tax": 0}]


def test_no_rate_at_zero_is_proposed_for_a_receipt_without_a_total_or_with_rates_it_could_not_read():
    for said in (
        {"kind": "receipt", "total": 3.5},
        {"kind": "invoice", "supplier_name": "Figma"},
        {"kind": "invoice", "total": 121, "vat_breakdown": [{"base": 100, "rate": 21}]},
    ):
        assert lines(said) is None, said


def test_arguments_that_are_not_an_object_propose_nothing():
    assert proposal.parsed("not json") is None
    assert proposal.parsed("[1, 2]") is None


def test_the_answer_is_the_arguments_of_its_one_call():
    from base.assistant.once import Answer

    called = Answer("", [{"call_id": "c", "name": "record_expense", "arguments": '{"supplier_name": "Kiosk"}'}])
    assert proposal.of_answer(called).supplier_name == "Kiosk"
    assert proposal.of_answer(Answer("I could not read it")) is None
