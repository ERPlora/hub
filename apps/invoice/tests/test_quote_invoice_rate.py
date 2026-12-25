"""The VAT rate the invoice of a quote takes (INVOICE-F35, INVOICE-F47): an item of the catalog is invoiced by the rule
its tax category has on the day the invoice is issued, so a quote whose rule changed since it was made says, item by
item, the rate its invoice takes today, the one the invoice's sheet starts with. The quote keeps its own rates and
figures, the ones its customer accepted. Nothing leaves the machine: any connection out of it fails the test."""

import datetime as dt
from decimal import Decimal

import pytest
from django.utils import timezone

from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import HUB_DB, run
from apps.invoice.tests.quoted import WORK, decide, make_quote
from apps.invoice.tests.test_line_catalog_refs import bottles, shampoo

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]
#: The catalogue's shampoo, taken from the tests of the references.
__all__ = ["shampoo"]

TAX_DATA = {"customer_tax_id": "B12345674", "customer_address": "Calle Luna 3"}
SECTION = {"kind": "section", "description": "Care"}
WEDNESDAY = dt.datetime(2026, 12, 9, 11, 0, tzinfo=dt.UTC)
THURSDAY = dt.datetime(2026, 12, 10, 11, 0, tzinfo=dt.UTC)


@pytest.fixture
def clock(monkeypatch):
    """``clock(instant)``: the clock stopped at ``instant`` (noon in Madrid)."""
    return lambda instant: monkeypatch.setattr(timezone, "now", lambda: instant)


def rate_from_thursday(key: str, rate: str) -> None:
    """Taxes › Rules (TAX-F07): the rule of ``key`` ends on Wednesday and another, at ``rate``, applies from Thursday."""
    [rule] = [row for row in run("tax.rule.list", {"tax_category_key": key}).rows if row.country_code == "ES" and not row.region_code]
    run("tax.rule.end", {"id": str(rule.id), "valid_to": "2026-12-09"})
    run("tax.rule.create", {"country_code": "ES", "tax_category_key": key, "rate_pct": rate, "valid_from": "2026-12-10"})


def accepted_on_wednesday(clock, *rows):
    clock(WEDNESDAY)
    quote = make_quote(lines=list(rows))
    decide("accept", quote)
    return quote


def rates(quote) -> list[tuple]:
    seen = run("invoice.quote.get", {"quote_id": str(quote.id)})
    return [(line.kind, line.tax_rate, line.invoice_tax_rate) for line in seen.lines]


def test_a_quote_whose_rule_changed_says_the_rate_its_invoice_takes_today_and_keeps_its_own(clock, shampoo):
    quote = accepted_on_wednesday(clock, SECTION, bottles(shampoo), WORK)
    assert rates(quote) == [
        ("section", Decimal("0"), None),
        ("item", Decimal("21.00"), Decimal("21.00")),
        ("item", Decimal("21.00"), None),
    ]

    clock(THURSDAY)
    rate_from_thursday("product.generic", "22")
    seen = run("invoice.quote.get", {"quote_id": str(quote.id)})

    assert rates(quote) == [
        ("section", Decimal("0"), None),
        ("item", Decimal("21.00"), Decimal("22.00")),
        ("item", Decimal("21.00"), None),
    ]
    assert (seen.tax_amount, seen.total_amount) == (420 + 16800, 2000 + 420 + 80000 + 16800)


def test_the_invoice_of_a_quote_whose_rule_changed_takes_the_rate_its_quote_said_it_would(clock, shampoo):
    quote = accepted_on_wednesday(clock, bottles(shampoo), WORK)
    clock(THURSDAY)
    rate_from_thursday("product.generic", "22")
    said = [line.invoice_tax_rate or line.tax_rate for line in run("invoice.quote.get", {"quote_id": str(quote.id)}).lines]

    [link] = run("invoice.quote.convert", {"number": quote.number, **TAX_DATA}).invoices
    invoice = Invoice.objects.get(pk=link.id)

    assert list(invoice.lines.order_by("position").values_list("tax_rate", flat=True)) == said == [Decimal("22"), Decimal("21")]
    assert (invoice.tax_amount, invoice.total_amount) == (440 + 16800, 2000 + 440 + 80000 + 16800)


def test_an_item_whose_category_has_no_rule_today_says_no_rate(clock, shampoo):
    run("tax.category.create", {"key": "shop.flowers", "name": "Flowers"})
    rule = run("tax.rule.create", {"country_code": "ES", "tax_category_key": "shop.flowers", "rate_pct": "10"})
    roses = {"description": "Roses", "quantity": "1", "unit_price": 900, "tax_category_key": "shop.flowers"}
    quote = accepted_on_wednesday(clock, roses)
    run("tax.rule.deactivate", {"id": str(rule.id)})

    assert rates(quote) == [("item", Decimal("10.00"), None)]
