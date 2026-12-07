"""Two devices making quotes at once (INVOICE-F28, INVOICE-F32): real sessions in threads, real row locks. Each quote
takes the next number of its year once, without a hole, also when the year's counter is born by them. An invoice of a
quote rectified while the rest of it is invoiced (INVOICE-F35) waits for the conversion: no quantity is counted twice
nor lost."""

import pytest

from apps.invoice.models import QuoteLine, QuoteLineInvoicing, QuoteSeries
from apps.invoice.tests.conftest import HUB_DB_COMMITTED, ISSUER, run
from apps.invoice.tests.quoted import make_quote
from apps.invoice.tests.test_quote_conversion_parts import accepted, convert, first_week
from apps.invoice.tests.test_quote_conversion_returns import rectify
from base.tenancy.tests.concurrency import at_once, meanwhile

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("plan_with_room")]


def locks_a_quote(sql: str) -> bool:
    """Whether a statement locks rows of a quote."""
    return sql.lstrip().startswith("SELECT") and 'FROM "invoice_quote"' in sql and "FOR UPDATE" in sql


def each_item_counts_what_invoices_in_force_took(quote) -> None:
    in_force = QuoteLineInvoicing.objects.exclude(invoice__status="cancelled")
    for line in QuoteLine.objects.filter(quote_id=quote.id, kind="item"):
        assert line.invoiced_quantity == sum(taken.quantity for taken in in_force.filter(line=line)), line.description


def test_six_quotes_at_once_take_six_numbers_in_a_row(today, factory_data):
    results = at_once(*(make_quote for _ in range(6)))
    assert sorted(result.number for result in results) == [f"PRE-{today.year}-{n:06d}" for n in range(1, 7)]
    assert QuoteSeries.objects.get(year=today.year).current_number == 6


def test_an_invoice_of_a_quote_rectified_while_the_rest_is_invoiced_leaves_each_item_with_what_invoices_in_force_took(
    factory_data,
):
    run("invoice.issuer.update", ISSUER)
    quote = accepted()
    first = convert(quote, **first_week()).invoices[0]
    results = at_once(lambda: rectify(first.number), lambda: convert(quote))
    assert not [result for result in results if isinstance(result, Exception)]
    each_item_counts_what_invoices_in_force_took(quote)


def test_a_rectification_issued_while_a_conversion_holds_its_quote_waits_for_it_and_neither_deadlocks(factory_data):
    run("invoice.issuer.update", ISSUER)
    quote = accepted()
    first = convert(quote, **first_week()).invoices[0]
    with meanwhile(locks_a_quote, lambda: rectify(first.number)) as outcome:
        convert(quote)
    assert not isinstance(outcome[0], Exception), outcome[0]
    each_item_counts_what_invoices_in_force_took(quote)
