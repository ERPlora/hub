"""What a sheet opens with is what it saves (INVOICE-F36, INVOICE-F47): a quote whose VAT rule changed since it was made
says, item by item, the rate that saving it gives, by the rule its tax category has now on the quote's date. The sheet
starts with that rate, so the total it shows is the one that stays. The quote keeps its own until it is saved."""

from decimal import Decimal

import pytest

from apps.invoice.tests.conftest import HUB_DB, run
from apps.invoice.tests.quoted import WORK, change, decide, make_quote
from apps.invoice.tests.test_line_catalog_refs import bottles, shampoo
from apps.invoice.tests.test_quote_invoice_rate import SECTION, THURSDAY, WEDNESDAY, clock, rate_from_thursday

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]
__all__ = ["clock", "shampoo"]

TAX_DATA = {"customer_tax_id": "B12345674", "customer_address": "Calle Luna 3"}


def seen(quote):
    return run("invoice.quote.get", {"quote_id": str(quote.id)})


def as_the_sheet_sends(quote, rate: str) -> list[dict]:
    """The rows of ``quote`` as its sheet sends them back untouched, each item at the ``rate`` it opened with."""
    rows = []
    for line in quote.lines:
        if line.kind != "item":
            rows.append({"kind": line.kind, "description": line.description})
            continue
        shown = getattr(line, rate)
        rows.append({
            "description": line.description,
            "quantity": str(line.quantity),
            "unit_price": str(line.unit_price),
            "tax_rate": str(line.tax_rate if shown is None else shown),
            **({"tax_category_key": line.tax_category_key} if line.tax_category_key else {}),
        })
    return rows


def rates(rows) -> list[Decimal]:
    return [Decimal(row["tax_rate"]) for row in rows if "tax_rate" in row]


@pytest.mark.parametrize(("kept", "rate"), [("quote", "current_tax_rate"), ("invoice", "invoice_tax_rate")])
def test_each_sheet_of_a_quote_opens_with_the_rates_it_saves(clock, shampoo, kept, rate):
    clock(THURSDAY)
    quote = make_quote(lines=[SECTION, bottles(shampoo), WORK])
    rate_from_thursday("product.generic", "22")
    if kept == "invoice":
        decide("accept", quote)
    rows = as_the_sheet_sends(seen(quote), rate)

    if kept == "quote":
        saved = change(quote, notes="Only a text", lines=rows)
    else:
        [link] = run("invoice.quote.convert", {"number": quote.number, **TAX_DATA, "lines": rows}).invoices
        saved = run("invoice.invoice.get", {"invoice_id": str(link.id)})

    assert rates(rows) == [Decimal("22"), Decimal("21")]
    assert [line.tax_rate for line in saved.lines if line.kind == "item"] == rates(rows)
    assert saved.total_amount == 2000 + 440 + 80000 + 16800


def test_a_quote_dated_before_the_change_is_saved_with_the_rule_of_its_date(clock, shampoo):
    clock(WEDNESDAY)
    quote = make_quote(lines=[bottles(shampoo), WORK])
    clock(THURSDAY)
    rate_from_thursday("product.generic", "22")

    [shown, typed] = seen(quote).lines
    saved = change(quote, notes="Only a text", lines=as_the_sheet_sends(seen(quote), "current_tax_rate"))

    assert (shown.current_tax_rate, shown.invoice_tax_rate, typed.current_tax_rate) == (Decimal("21"), Decimal("22"), None)
    assert saved.total_amount == quote.total_amount


def test_reading_a_quote_whose_rule_changed_keeps_what_it_says(clock, shampoo):
    clock(THURSDAY)
    quote = make_quote(lines=[bottles(shampoo)])
    rate_from_thursday("product.generic", "22")

    again = seen(quote)

    assert (again.lines[0].tax_rate, again.lines[0].current_tax_rate) == (Decimal("21"), Decimal("22"))
    assert again.total_amount == quote.total_amount == 2420
