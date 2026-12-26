"""The rates a sheet asks for as it is written (INVOICE-F03, INVOICE-F29, INVOICE-F47): what the tax category of each
item takes on the document's date, its rate and its equivalence surcharge, as saving it will."""

from decimal import Decimal

import pytest
from live.errors import PermissionDenied

from apps.invoice.tests.conftest import HUB_DB, ctx_with, run
from apps.invoice.tests.test_quote_invoice_rate import THURSDAY, WEDNESDAY, clock, rate_from_thursday

pytestmark = HUB_DB
__all__ = ["clock"]

OF_QUOTES = "invoice.quote.category_rates"
OF_INVOICES = "invoice.invoice.category_rates"


def rates(name=OF_QUOTES, ctx=None, **asked):
    answer = run(name, {"categories": ["product.generic"], **asked}, ctx)
    return [(row.tax_category_key, row.tax_rate, row.surcharge_rate) for row in answer.rates]


@pytest.mark.parametrize("name", [OF_QUOTES, OF_INVOICES])
def test_each_category_says_its_rate_on_the_day_of_the_document_and_today_s_without_one(clock, name):
    clock(WEDNESDAY)
    rate_from_thursday("product.generic", "22")
    assert rates(name) == [("product.generic", Decimal("21"), Decimal(0))]
    assert rates(name, date="2026-12-10") == [("product.generic", Decimal("22"), Decimal(0))]
    clock(THURSDAY)
    assert rates(name) == [("product.generic", Decimal("22"), Decimal(0))]
    assert rates(name, date="2026-12-09") == [("product.generic", Decimal("21"), Decimal(0))]


def test_a_surcharge_is_said_apart_from_the_rate_it_goes_with():
    surcharge("product.generic", "5.2")
    assert rates() == [("product.generic", Decimal("21"), Decimal("5.2"))]


def test_a_category_with_no_rule_that_day_says_no_rate():
    assert rates(categories=["nothing.like.this"]) == [("nothing.like.this", None, Decimal(0))]
    assert rates(categories=[]) == []


@pytest.mark.parametrize(
    ("name", "allowed", "refused"),
    [(OF_QUOTES, "invoice.add_quote", "invoice.add_invoice"), (OF_INVOICES, "invoice.add_invoice", "invoice.add_quote")],
)
def test_whoever_writes_each_document_reads_them_with_its_own_permission(name, allowed, refused):
    assert rates(name, ctx_with(allowed)) == [("product.generic", Decimal("21"), Decimal(0))]
    with pytest.raises(PermissionDenied):
        rates(name, ctx_with(refused))


def surcharge(key: str, rate: str) -> None:
    """Taxes › Rules (TAX-F06): an equivalence surcharge under the national rule of ``key``."""
    [rule] = [row for row in run("tax.rule.list", {"tax_category_key": key}).rows if row.country_code == "ES" and not row.region_code]
    run("tax.rule.create", {"country_code": "ES", "tax_category_key": key, "rate_pct": rate, "tax_type": "surcharge", "parent_id": str(rule.id)})
