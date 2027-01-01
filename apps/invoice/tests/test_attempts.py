"""An invoice or a quote asked for twice by the same attempt (INVOICE-F03, F35, F36): the answer of the first was lost on its way and the
sheet's «Retry» sends it again with its key. One invoice and one number; the retry gets the invoice the first issued."""

from datetime import timedelta

import pytest
from django.utils import timezone
from live.errors import Conflict
from live.models import OutboxEvent

from apps.invoice.models import Invoice, InvoiceSeries, Quote
from apps.invoice.tests.conftest import HUB_DB, ISSUER, run
from apps.invoice.tests.manual import LINE, RECIPIENT, manual
from apps.invoice.tests.quoted import WORK, decide, make_quote
from base.tests.sent_twice import sent_twice

pytestmark = HUB_DB
KEY = "invoice-0190c5a0-0001"
RECIPIENT_TAX = {key: RECIPIENT[key] for key in ("customer_tax_id", "customer_address")}


@pytest.fixture(autouse=True)
def issuer_set_up(in_business_a):
    run("invoice.issuer.update", ISSUER)


def issued() -> tuple[int, int]:
    """How many invoices there are and how many numbers their series gave."""
    return Invoice.objects.count(), sum(InvoiceSeries.objects.values_list("current_number", flat=True))


def accepted():
    quote = make_quote()
    decide("accept", quote)
    return quote


def convert(quote, quantity="8", **more):
    """The invoice of ``quantity`` of the quote's twenty hours."""
    lines = [{**WORK, "quantity": quantity, "quote_position": 1}]
    return run("invoice.quote.convert", {"quote_id": str(quote.id), **RECIPIENT_TAX, "lines": lines, **more})


def test_the_same_attempt_sent_again_gets_the_invoice_it_issued():
    first, again = sent_twice("invoice.invoice.create", manual, KEY)
    assert (again.id, again.number) == (first.id, first.number)
    assert issued() == (1, 1)
    assert OutboxEvent.objects.filter(name="invoice.invoice.issued").count() == 1


def test_the_retry_gets_its_invoice_although_a_later_one_was_issued_in_between():
    yesterday = str(timezone.localdate() - timedelta(days=1))
    first = manual(attempt_key=KEY, issue_date=yesterday)
    manual()
    assert manual(attempt_key=KEY, issue_date=yesterday).id == first.id
    assert issued() == (2, 2)


def test_two_attempts_with_the_same_content_are_two_invoices():
    manual(attempt_key=KEY)
    manual(attempt_key=f"{KEY}-other")
    manual()
    manual()
    assert issued() == (4, 4)


def test_its_key_with_other_content_is_refused_naming_the_invoice_already_issued():
    first = manual(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        manual(attempt_key=KEY, lines=[{**LINE, "unit_price": 2000}])
    assert refused.value.code == "invoice.attempt_key_reused"
    assert first.number in refused.value.message
    assert issued() == (1, 1)


def test_a_refused_attempt_issues_with_the_same_key_once_corrected():
    with pytest.raises(Conflict):
        manual(attempt_key=KEY, issue_date="2999-01-01")
    manual(attempt_key=KEY)
    assert issued() == (1, 1)


def test_the_same_conversion_sent_again_invoices_that_part_of_the_quote_once():
    quote = accepted()
    first, again = sent_twice("invoice.quote.convert", lambda **key: convert(quote, **key), KEY)
    assert [invoice.id for invoice in again.invoices] == [invoice.id for invoice in first.invoices]
    assert (again.status, str(again.lines[0].invoiced_quantity)) == ("partially_invoiced", "8.000")
    assert issued() == (1, 1)


def test_a_conversion_that_left_nothing_to_invoice_answers_its_retry_instead_of_refusing_it():
    quote = accepted()
    convert(quote, "20", attempt_key=KEY)
    assert convert(quote, "20", attempt_key=KEY).status == "invoiced"
    assert issued() == (1, 1)


def test_a_conversion_with_its_key_and_other_content_is_refused():
    quote = accepted()
    convert(quote, attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        convert(quote, "12", attempt_key=KEY)
    assert refused.value.code == "invoice.attempt_key_reused"
    assert Quote.objects.get(pk=quote.id).invoices.count() == 1
    assert issued() == (1, 1)


def test_the_same_quote_sent_again_is_one_quote_and_one_number(today):
    first, again = sent_twice("invoice.quote.create", make_quote, KEY)
    assert (again.id, again.number) == (first.id, first.number)
    assert Quote.objects.count() == 1
    assert OutboxEvent.objects.filter(name="invoice.quote.created").count() == 1
    assert make_quote(attempt_key=f"{KEY}-other").number == f"PRE-{today.year}-000002"


def test_a_quote_with_its_key_and_other_content_is_refused_naming_the_one_already_saved():
    first = make_quote(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        make_quote(attempt_key=KEY, notes="Other notes")
    assert refused.value.code == "invoice.quote_attempt_key_reused"
    assert first.number in refused.value.message
    assert Quote.objects.count() == 1
