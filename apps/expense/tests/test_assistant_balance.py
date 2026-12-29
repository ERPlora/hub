"""What the assistant is told of the balance's result (EXPENSE-F15): it already leaves the VAT out, so the VAT to pay
is never taken off it, whatever the period holds."""

import datetime as dt

import pytest
from live import assistant
from live.operations import get

from apps.expense.schemas import BalanceOut
from apps.expense.tests.conftest import HUB_DB, make_expense, ready_to_confirm, run
from apps.invoice.tests.manual import line, manual

#: Noon of 18 December 2026 in Madrid.
DEC_18 = ("Europe/Madrid", dt.datetime(2026, 12, 18, 11, 0, tzinfo=dt.UTC))
DEC_5 = dt.date(2026, 12, 5)


def test_the_assistant_hears_that_the_vat_to_pay_is_not_taken_off_the_result():
    heard = assistant.tool_spec(get("expense.balance.summary"))["description"]
    assert (
        "the result (income less expenses, with output and input VAT already left out: the VAT to pay is not taken off "
        "it, nor the VAT to offset added to it), output and input VAT with the VAT to pay or to offset (an estimate)"
    ) in heard


def test_the_api_says_it_of_each_figure():
    said = {name: BalanceOut.model_fields[name].description for name in ("result", "vat_due", "vat_to_offset")}
    assert said == {
        "result": "Income less expenses, in cents, with output and input VAT already left out.",
        "vat_due": "Output VAT less input VAT when it is more, an estimate of the VAT to pay, in cents; else 0. It is "
        "not taken off the result.",
        "vat_to_offset": "Input VAT less output VAT when it is more, the VAT left to offset, in cents; else 0. It is "
        "not added to the result.",
    }


def invoice(base: int, rate: str, tax: int) -> dict:
    return {"kind": "invoice", "lines": [(base, rate, tax)], "total": base + tax}


@HUB_DB
@pytest.mark.parametrize(
    ("charged", "spent"),
    [
        pytest.param([100000], [invoice(10000, "21.00", 2100)], id="vat-to-pay"),
        pytest.param([1000], [invoice(10000, "21.00", 2100)], id="vat-to-offset"),
        pytest.param([100000], [invoice(10000, "0.00", 0)], id="an-invoice-without-vat"),
        pytest.param([100000], [{"kind": "receipt", "lines": [(1000, "21.00", 210)], "total": 1210}], id="a-receipt"),
        pytest.param([100000], [{"kind": "receipt", "total": 350}], id="a-receipt-without-breakdown"),
        pytest.param([100000], [invoice(10000, "21.00", 2100), invoice(-4000, "21.00", -840)], id="a-supplier-s-credit-note"),
    ],
)
def test_the_result_is_what_is_left_once_the_vat_is_settled(at, issuer, nothing_leaves, charged, spent):
    at(DEC_18)
    for price in charged:
        manual(issue_date="2026-12-03", lines=[line(price, "21")])
    for position, expense in enumerate(spent):
        make = ready_to_confirm if expense["kind"] == "invoice" else make_expense
        make(status="confirmed", issue_date=DEC_5, **{"number": f"F-{position}", **expense})
    came_in = run("invoice.invoice.revenue", {"period": "this_month"}).total
    went_out = sum(expense["total"] for expense in spent)
    answer = run("expense.balance.summary", {"period": "this_month"})
    assert answer.result == came_in - went_out - answer.vat_due + answer.vat_to_offset
