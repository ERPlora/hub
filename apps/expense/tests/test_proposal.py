"""What a reading proposes: the one tool the assistant answers with, and its arguments checked one datum at a time, so a
datum that does not hold is left empty and the rest stay."""

import datetime as dt
import json
from decimal import Decimal

import pytest

from apps.expense import proposal


def test_the_tool_takes_every_datum_of_the_form_and_any_may_be_empty():
    tool = proposal.TOOL
    assert (tool["type"], tool["name"]) == ("function", "record_expense")
    parameters = tool["parameters"]
    assert set(parameters["properties"]) == {
        "kind", "supplier_name", "supplier_tax_id", "number", "issue_date", "vat_breakdown", "withholding_rate",
        "withholding_amount", "total", "currency", "category", "paid", "due_date",
    }  # fmt: skip
    assert parameters.get("required", []) == []
    assert "empty" in proposal.INSTRUCTIONS
    assert "euros" not in proposal.INSTRUCTIONS
    assert "without its VAT" in parameters["properties"]["vat_breakdown"]["description"]


def test_amounts_become_cents_and_dates_days():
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


def vat_lines(said: dict) -> list[dict] | None:
    return proposal.parsed(json.dumps(said)).model_dump()["vat_breakdown"]


def test_an_invoice_without_any_vat_but_with_a_total_proposes_one_line_at_0_percent():
    said = {"kind": "invoice", "supplier_name": "Figma Inc", "total": 9.67}
    assert vat_lines(said) == [{"base": 967, "rate": Decimal("0"), "tax": 0}]
    assert vat_lines({**said, "kind": "", "vat_breakdown": []}) == [{"base": 967, "rate": Decimal("0"), "tax": 0}]


def test_the_line_at_0_percent_keeps_the_total_read_when_income_tax_is_withheld():
    said = {"supplier_name": "Academia Sol", "total": 85, "withholding_rate": 15, "withholding_amount": 15}
    assert vat_lines(said) == [{"base": 10000, "rate": Decimal("0"), "tax": 0}]


@pytest.mark.parametrize(
    "said",
    [
        {"kind": "receipt", "supplier_name": "Kiosk", "total": 3.5},
        {"kind": "invoice", "supplier_name": "Iberdrola"},
        {"kind": "invoice", "total": 121, "vat_breakdown": [{"base": 100, "rate": 300, "tax": 21}]},
    ],
    ids=["a receipt", "no total", "VAT lines that do not hold"],
)
def test_no_line_at_0_percent_is_proposed_for_a_receipt_without_a_total_or_when_vat_was_read(said):
    assert vat_lines(said) is None


def test_a_document_that_does_not_say_it_is_paid_proposes_nothing_about_the_payment():
    assert proposal.parsed(json.dumps({"paid": False})).paid is None
    assert proposal.parsed(json.dumps({"paid": True})).paid is True


def test_a_total_with_its_vat_included_read_as_the_base_keeps_the_total_and_takes_the_vat_out_of_the_base():
    said = {"total": 605, "vat_breakdown": [{"base": 605, "rate": 21, "tax": 105}]}
    read = proposal.parsed(json.dumps(said)).model_dump()
    assert (read["total"], read["vat_breakdown"]) == (60500, [{"base": 50000, "rate": Decimal("21"), "tax": 10500}])


def test_the_base_of_a_single_line_that_does_not_add_up_comes_from_the_total_and_the_withholding():
    said = {"total": 106, "withholding_amount": 15, "vat_breakdown": [{"base": 121, "rate": 21, "tax": 21}]}
    assert proposal.parsed(json.dumps(said)).model_dump()["vat_breakdown"] == [{"base": 10000, "rate": Decimal("21"), "tax": 2100}]


def test_several_lines_and_a_line_whose_tax_is_above_the_total_stay_as_read():
    several = [{"base": 100, "rate": 21, "tax": 21}, {"base": 50, "rate": 10, "tax": 5}]
    assert [line.base for line in proposal.parsed(json.dumps({"total": 99, "vat_breakdown": several})).vat_breakdown] == [10000, 5000]
    above = {"total": 10, "vat_breakdown": [{"base": 100, "rate": 21, "tax": 21}]}
    assert proposal.parsed(json.dumps(above)).vat_breakdown[0].base == 10000


def test_the_currency_of_the_document_is_its_code():
    assert proposal.parsed(json.dumps({"currency": " usd "})).currency == "USD"
    assert proposal.parsed(json.dumps({"currency": "dollars"})).currency is None


def test_arguments_that_are_not_an_object_propose_nothing():
    assert proposal.parsed("not json") is None
    assert proposal.parsed("[1, 2]") is None


def test_the_answer_is_the_arguments_of_its_one_call():
    from base.assistant.once import Answer

    called = Answer("", [{"call_id": "c", "name": "record_expense", "arguments": '{"supplier_name": "Kiosk"}'}])
    assert proposal.of_answer(called).supplier_name == "Kiosk"
    assert proposal.of_answer(Answer("I could not read it")) is None
