"""What the assistant reads of the balance's result (EXPENSE-F15): beside the figure, in the person's language, that it
is what the business is left with once its VAT is settled. With the result and the VAT to pay side by side and nothing
else, the assistant took one off the other."""

import dataclasses
import datetime as dt
import json

import pytest
from live import assistant
from live.operations import get
from live.sensitive import hidden

from apps.expense.schemas import BalanceOut
from apps.expense.tests.conftest import HUB_DB, ctx_for, make_expense, ready_to_confirm, run
from apps.invoice.tests.manual import line, manual
from base.tests.test_assistant_yes_for_its_card import turn_as
from base.tests.test_services_assistant import call

#: Noon of 18 December 2026 in Madrid.
DEC_18 = ("Europe/Madrid", dt.datetime(2026, 12, 18, 11, 0, tzinfo=dt.UTC))
DEC_5 = dt.date(2026, 12, 5)

SUMMARY = "expense.balance.summary"
NAMES = {
    "es": {
        "vat_due_taken_off": "Lo que le queda al negocio, con el IVA a pagar ya descontado",
        "vat_to_offset_counted": "Lo que le queda al negocio, con el IVA a compensar ya contado",
    },
    "en": {
        "vat_due_taken_off": "What the business is left with, the VAT to pay already taken off",
        "vat_to_offset_counted": "What the business is left with, the VAT to offset already counted",
    },
}


def invoice(base: int, rate: str, tax: int) -> dict:
    return {"kind": "invoice", "lines": [(base, rate, tax)], "total": base + tax}


def books(charged: list[int], spent: list[dict]) -> None:
    for price in charged:
        manual(issue_date="2026-12-03", lines=[line(price, "21")])
    for position, expense in enumerate(spent):
        make = ready_to_confirm if expense["kind"] == "invoice" else make_expense
        make(status="confirmed", issue_date=DEC_5, **{"number": f"F-{position}", **expense})


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
@pytest.mark.parametrize(
    ("charged", "code"),
    [pytest.param(100000, "vat_due_taken_off", id="to-pay"), pytest.param(1000, "vat_to_offset_counted", id="to-offset")],
)
def test_the_assistant_reads_beside_the_result_that_its_vat_is_settled(
    at, issuer, nothing_leaves, language, charged, code
):
    at(DEC_18)
    books([charged], [invoice(10000, "21.00", 2100)])
    person = ctx_for(language=language)
    heard = json.loads(turn_as(person, call(SUMMARY, {"period": "this_month"}))["append"][0]["content"])
    assert heard["result_is"] == code
    assert heard["screen_names"]["result_is"] == {code: NAMES[language][code]}
    keys = list(heard)
    assert keys[keys.index("result") + 1] == "result_is"
    assert {"vat_due", "vat_to_offset"} <= set(keys)


def test_the_assistant_hears_what_the_result_is_before_it_asks_for_it():
    heard = assistant.tool_spec(get(SUMMARY))["description"]
    assert (
        "the result (what the business is left with: income less expenses, the VAT to pay already taken off and the VAT "
        "to offset already counted), output and input VAT with the VAT to pay or to offset (an estimate)"
    ) in heard


def test_the_api_says_it_of_each_figure():
    said = {name: BalanceOut.model_fields[name].description for name in ("result", "result_is", "vat_due", "vat_to_offset")}
    assert said == {
        "result": "What the business is left with: income less expenses, in cents, its VAT already settled.",
        "result_is": "How the result has its VAT settled: the VAT to pay already taken off, or the VAT to offset already "
        "counted.",
        "vat_due": "Output VAT less input VAT when it is more, an estimate of the VAT to pay, in cents; else 0. Already "
        "taken off the result.",
        "vat_to_offset": "Input VAT less output VAT when it is more, the VAT left to offset, in cents; else 0. Already "
        "counted in the result.",
    }


@HUB_DB
def test_whoever_may_not_see_the_totals_reads_neither_the_result_nor_what_it_is(at, issuer, nothing_leaves):
    at(DEC_18)
    books([1000], [invoice(10000, "21.00", 2100)])
    viewer = dataclasses.replace(ctx_for(), permissions=frozenset({"expense.view_balance"}))
    shown = hidden(viewer, run(SUMMARY, {"period": "this_month"}))
    assert (shown.result, shown.result_is) == (None, None)


@HUB_DB
@pytest.mark.parametrize(
    ("charged", "spent"),
    [
        pytest.param([100000], [invoice(10000, "21.00", 2100)], id="vat-to-pay"),
        pytest.param([1000], [invoice(10000, "21.00", 2100)], id="vat-to-offset"),
        pytest.param([], [], id="nothing"),
        pytest.param([100000], [invoice(10000, "0.00", 0)], id="an-invoice-without-vat"),
        pytest.param([100000], [{"kind": "receipt", "lines": [(1000, "21.00", 210)], "total": 1210}], id="a-receipt"),
        pytest.param([100000], [{"kind": "receipt", "total": 350}], id="a-receipt-without-breakdown"),
        pytest.param([100000], [invoice(10000, "21.00", 2100), invoice(-4000, "21.00", -840)], id="a-supplier-s-credit-note"),
        # What is withheld is paid too, to the tax agency instead of the supplier: the invoice costs the same.
        pytest.param(
            [100000],
            [invoice(10000, "21.00", 2100) | {"total": 10600, "withholding_rate": "15.00", "withholding_amount": 1500}],
            id="an-invoice-with-withholding",
        ),
    ],
)
def test_the_result_is_what_is_left_once_the_vat_is_settled(at, issuer, nothing_leaves, charged, spent):
    at(DEC_18)
    books(charged, spent)
    came_in = run("invoice.invoice.revenue", {"period": "this_month"}).total
    went_out = sum(expense["total"] + expense.get("withholding_amount", 0) for expense in spent)
    answer = run(SUMMARY, {"period": "this_month"})
    assert answer.result == came_in - went_out - answer.vat_due + answer.vat_to_offset
    assert answer.result_is == ("vat_to_offset_counted" if answer.vat_to_offset else "vat_due_taken_off")
