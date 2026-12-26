"""What a sheet shows is what it saves (INVOICE-F03, INVOICE-F36, INVOICE-F47): the server gives each item of the
catalog the rate and the surcharge its tax category has on the document's date, the same the sheet asks for as it is
written. ``sheet_totals.json`` holds the totals both add up: here, what the server keeps; in
``frontend/lib/sheetFigures.test.ts``, what the sheet shows."""

import json
from decimal import Decimal
from pathlib import Path

import pytest

from apps.invoice.tests.conftest import HUB_DB, run
from apps.invoice.tests.manual import manual
from apps.invoice.tests.quoted import WORK, change, decide, make_quote, stored
from apps.invoice.tests.test_line_catalog_refs import bottles, shampoo
from apps.invoice.tests.test_queries_category_rates import surcharge
from apps.invoice.tests.test_quote_invoice_rate import SECTION, THURSDAY, WEDNESDAY, clock, rate_from_thursday

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]
__all__ = ["clock", "shampoo"]

TAX_DATA = {"customer_tax_id": "B12345674", "customer_address": "Calle Luna 3"}
TOTALS = json.loads((Path(__file__).parent / "sheet_totals.json").read_text())


def asked(document: str, rows, **date) -> dict:
    keys = sorted({row.tax_category_key for row in rows if row.tax_category_key})
    answer = run(f"invoice.{document}.category_rates", {"categories": keys, **date})
    return {row.tax_category_key: row.tax_rate for row in answer.rates}


def as_the_sheet_sends(quote, document: str, **date) -> list[dict]:
    """The rows of ``quote`` as the sheet of ``document`` sends them untouched, dated ``date``: each item of the
    catalog at the rate the sheet asked for."""
    found = asked(document, quote.lines, **date)
    rows = []
    for line in quote.lines:
        if line.kind != "item":
            rows.append({"kind": line.kind, "description": line.description})
            continue
        rows.append({
            "description": line.description,
            "quantity": str(line.quantity),
            "unit_price": str(line.unit_price),
            "tax_rate": str(found.get(line.tax_category_key, line.tax_rate)),
            **({"tax_category_key": line.tax_category_key} if line.tax_category_key else {}),
            **({"product_id": str(line.product_id)} if line.product_id else {}),
        })
    return rows


def rates(rows) -> list[Decimal]:
    return [Decimal(row["tax_rate"]) for row in rows if "tax_rate" in row]


def kept(document) -> list[Decimal]:
    return [line.tax_rate for line in document.lines if line.kind == "item"]


def convert(quote, rows, **date):
    [link] = run("invoice.quote.convert", {"number": quote.number, **TAX_DATA, "lines": rows, **date}).invoices
    return run("invoice.invoice.get", {"invoice_id": str(link.id)})


@pytest.mark.parametrize("document", ["quote", "invoice"])
def test_each_sheet_of_a_quote_whose_rule_changed_saves_the_rates_it_shows(clock, shampoo, document):
    clock(THURSDAY)
    quote = make_quote(lines=[SECTION, bottles(shampoo), WORK])
    rate_from_thursday("product.generic", "22")
    rows = as_the_sheet_sends(quote, document)

    if document == "quote":
        saved = change(quote, notes="Only a text", lines=rows)
    else:
        decide("accept", quote)
        saved = convert(quote, rows)

    assert rates(rows) == kept(saved) == [Decimal("22"), Decimal("21")]
    assert saved.total_amount == 2000 + 440 + 80000 + 16800


@pytest.mark.parametrize(("date", "rate", "total"), [("2026-12-10", "22", 99240), ("2026-12-09", "21", 99220)])
def test_moving_a_quote_to_another_day_saves_the_rate_the_sheet_shows_for_that_day(clock, shampoo, date, rate, total):
    clock(WEDNESDAY)
    quote = make_quote(lines=[bottles(shampoo), WORK])
    rate_from_thursday("product.generic", "22")

    rows = as_the_sheet_sends(quote, "quote", date=date)
    saved = change(quote, date=date, lines=rows)

    assert rates(rows) == kept(saved) == [Decimal(rate), Decimal("21")]
    assert saved.total_amount == total


def test_an_invoice_dated_before_the_change_is_issued_with_the_rate_its_sheet_shows_for_that_day(clock, shampoo):
    clock(THURSDAY)
    quote = make_quote(lines=[bottles(shampoo), WORK])
    rate_from_thursday("product.generic", "22")
    decide("accept", quote)

    rows = as_the_sheet_sends(quote, "invoice", date="2026-12-09")
    invoice = convert(quote, rows, issue_date="2026-12-09")

    assert rates(rows) == kept(invoice) == [Decimal("21"), Decimal("21")]
    assert invoice.total_amount == 99220


@pytest.mark.parametrize("status", ["accept", "reject"])
def test_an_answered_quote_keeps_the_rates_it_was_answered_with(clock, shampoo, status):
    clock(THURSDAY)
    quote = make_quote(lines=[bottles(shampoo), WORK])
    decide(status, quote)
    rate_from_thursday("product.generic", "22")

    seen = run("invoice.quote.get", {"quote_id": str(quote.id)})

    assert (kept(seen), seen.total_amount) == ([Decimal("21"), Decimal("21")], 99220)


@pytest.mark.parametrize("document", ["quote", "invoice"])
@pytest.mark.parametrize("case", TOTALS, ids=lambda case: case["case"])
def test_the_server_keeps_the_total_the_sheet_adds_up(case, document):
    if Decimal(case["surcharge_rate"]):
        surcharge("product.generic", case["surcharge_rate"])
    [rate] = run(f"invoice.{document}.category_rates", {"categories": ["product.generic"]}).rates
    rows = [
        {
            "description": "Item",
            "quantity": row["quantity"],
            "unit_price": row["unit_price"],
            "tax_rate": case["tax_rate"],
            **({"tax_category_key": "product.generic"} if row["from_category"] else {}),
        }
        for row in case["rows"]
    ]

    saved = make_quote(lines=rows) if document == "quote" else manual(lines=rows)

    assert (rate.tax_rate, rate.surcharge_rate) == (Decimal(case["tax_rate"]), Decimal(case["surcharge_rate"]))
    assert saved.total_amount == case["total"]


def test_saving_the_same_rows_after_a_surcharge_was_added_keeps_the_total_with_it(shampoo):
    quote = make_quote(lines=[bottles(shampoo), WORK])
    surcharge("product.generic", "5.2")

    saved = change(quote, lines=as_the_sheet_sends(quote, "quote"))

    assert (quote.total_amount, saved.total_amount, stored(quote).total_amount) == (99220, 99324, 99324)
