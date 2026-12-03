"""Converting an accepted quote into an invoice (INVOICE-F35): without rows, the invoice is issued by hand with the
quote's customer, lines and notes, and the quote is left invoiced, linked with it both ways. Only an accepted quote is
converted, or one invoiced in part (``test_quote_conversion_parts.py``); a refusal issues nothing and spends no
number."""

import datetime as dt

import pytest
from live.context import OperationContext
from live.errors import Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent

from apps.invoice.models import Invoice, InvoiceSeries
from apps.invoice.tests.conftest import B, HUB_DB, ctx_for, run
from apps.invoice.tests.quoted import WORK, decide, make_quote, stored
from base.tenancy.context import use_hub

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer")]

#: What a full invoice needs of its customer and a quote does not ask for.
TAX_DATA = {"customer_tax_id": "B12345674", "customer_address": "Calle Luna 3"}
MATERIALS = {"description": "Materials", "quantity": "2.5", "unit_price": 1999, "tax_rate": "10"}


def accepted(ctx=None, **more):
    quote = make_quote(ctx, **more)
    decide("accept", quote, ctx)
    return quote


def convert(quote, ctx=None, **more):
    return run("invoice.quote.convert", {"number": quote.number, **more}, ctx)


def spent() -> tuple[int, int]:
    """How many invoices there are and how many numbers their series gave."""
    return Invoice.objects.count(), sum(InvoiceSeries.objects.values_list("current_number", flat=True))


def events(name: str) -> list[dict]:
    return list(OutboxEvent.objects.filter(name=name).order_by("created_at").values_list("payload", flat=True))


def refused(quote, ctx=None, **more) -> Exception:
    before = (spent(), stored(quote).status)
    with pytest.raises((Conflict, PermissionDenied)) as error:
        convert(quote, ctx, **TAX_DATA, **more)
    assert (spent(), stored(quote).status) == before
    assert not stored(quote).invoices.exists()
    return error.value


def test_an_accepted_quote_is_issued_as_a_manual_invoice_with_its_lines_and_notes(today):
    quote = accepted(notes="Materials not included.", lines=[WORK, MATERIALS])
    out = convert(quote, **TAX_DATA)
    invoice = Invoice.objects.get(pk=out.invoices[0].id)
    assert (invoice.number, invoice.invoice_type, invoice.source_type) == (f"FACT-{today.year}-000001", "F1", "manual")
    assert (invoice.customer_name, invoice.customer_tax_id, invoice.customer_address) == (
        "Reformas Lema",
        "B12345674",
        "Calle Luna 3",
    )
    assert (invoice.notes, invoice.issue_date) == ("Materials not included.", today)
    issued = [(line.description, line.quantity, line.unit_price, line.tax_rate) for line in invoice.lines.all()]
    quoted = [(line.description, line.quantity, line.unit_price, line.tax_rate) for line in quote.lines]
    assert issued == quoted
    amounts = ("base_amount", "tax_amount", "total_amount")
    assert [getattr(invoice, field) for field in amounts] == [getattr(quote, field) for field in amounts]


def test_the_quote_is_left_invoiced_and_linked_with_its_invoice_both_ways():
    quote = accepted()
    out = convert(quote, **TAX_DATA)
    made = Invoice.objects.get()
    assert (out.status, [(link.id, link.number) for link in out.invoices]) == ("invoiced", [(made.id, made.number)])
    assert list(stored(quote).invoices.values_list("id", flat=True)) == [made.id]
    read = run("invoice.quote.get", {"number": quote.number})
    assert (read.status, [link.number for link in read.invoices]) == ("invoiced", [made.number])
    invoice = run("invoice.invoice.get", {"invoice_id": str(made.id)})
    assert (invoice.quote.id, invoice.quote.number) == (quote.id, quote.number)
    assert run("invoice.quote.get", {"number": make_quote().number}).invoices == []


def test_an_invoice_issued_by_hand_comes_from_no_quote():
    convert(accepted(), **TAX_DATA)
    made = run("invoice.invoice.create", {"customer_name": "Reformas Lema", **TAX_DATA, "lines": [WORK]})
    assert made.quote is None


def test_converting_announces_the_quote_invoiced_and_the_invoice_issued():
    quote = accepted()
    out = convert(quote, **TAX_DATA)
    [made] = out.invoices
    assert events("invoice.quote.invoiced") == [
        {"quote_id": str(quote.id), "number": quote.number, "invoice_id": str(made.id), "invoice_number": made.number}
    ]
    assert [event["invoice_id"] for event in events("invoice.invoice.issued")] == [str(made.id)]


def test_the_customer_card_of_the_quote_gives_the_invoice_its_tax_id_and_address(customer):
    card = customer("Reformas Lema SL", tax_id="B12345674", address="Calle Luna 3", city="Lugo", postal_code="27001")
    quote = accepted(customer_name="", customer_id=str(card.id))
    invoice = Invoice.objects.get(pk=convert(quote).invoices[0].id)
    assert (invoice.customer_id, invoice.customer_name, invoice.customer_tax_id) == (
        card.id,
        "Reformas Lema SL",
        "B12345674",
    )
    assert invoice.customer_address == "Calle Luna 3, 27001 Lugo"


def test_an_empty_card_issues_the_invoice_to_the_customer_written_without_the_quotes_card(customer):
    card = customer("Reformas Lema SL", tax_id="B12345674", address="Calle Luna 3")
    quote = accepted(customer_id=str(card.id))
    other = {"customer_tax_id": "B76543214", "customer_address": "Calle Mar 2"}
    invoice = Invoice.objects.get(pk=convert(quote, customer_id="", customer_name="Otra Empresa SL", **other).invoices[0].id)
    assert (invoice.customer_id, invoice.customer_name, invoice.customer_tax_id) == (None, "Otra Empresa SL", "B76543214")
    assert stored(quote).customer_id == card.id


def test_an_empty_card_keeps_the_quotes_name_when_none_is_written(customer):
    card = customer("Reformas Lema SL", tax_id="B12345674", address="Calle Luna 3")
    quote = accepted(customer_id=str(card.id))
    invoice = Invoice.objects.get(pk=convert(quote, customer_id="", **TAX_DATA).invoices[0].id)
    assert (invoice.customer_id, invoice.customer_name) == (None, "Reformas Lema")


def test_what_the_invoice_needs_and_the_quote_lacks_is_said_when_converting(today):
    run("invoice.series.create", {"code": "OBRA", "invoice_type": "F1", "year": today.year})
    quote = accepted()
    due = today + dt.timedelta(days=30)
    terms = {"series_code": "OBRA", "due_date": due.isoformat(), "withholding_rate": 15, "payment_method": "Bizum"}
    out = convert(quote, **TAX_DATA, **terms)
    invoice = Invoice.objects.get(pk=out.invoices[0].id)
    assert (invoice.series_code, invoice.due_date, invoice.payment_method) == ("OBRA", due, "Bizum")
    assert (invoice.withholding_rate, invoice.withholding_amount) == (15, round(quote.base_amount * 0.15))


@pytest.mark.parametrize("answer", [None, "reject"])
def test_only_an_accepted_quote_is_converted(answer):
    quote = make_quote()
    if answer:
        decide(answer, quote)
    assert refused(quote).code == "invoice.quote_not_accepted"


def test_a_quote_invoiced_in_full_is_not_converted_again():
    quote = accepted()
    convert(quote, **TAX_DATA)
    before = spent()
    with pytest.raises(Conflict) as error:
        convert(quote, **TAX_DATA)
    assert (error.value.code, spent(), stored(quote).status) == ("invoice.quote_not_accepted", before, "invoiced")


def test_a_full_invoice_without_the_customers_tax_data_is_refused_and_the_quote_stays_accepted():
    quote = accepted()
    before = spent()
    with pytest.raises(Conflict) as error:
        convert(quote)
    assert (error.value.code, error.value.fields.keys()) == (
        "invoice.recipient_incomplete",
        {"customer_tax_id", "customer_address"},
    )
    assert (spent(), stored(quote).status, stored(quote).invoices.count()) == (before, "accepted", 0)


def test_whoever_cannot_issue_invoices_does_not_convert_a_quote():
    quote = accepted()
    admin = ctx_for()
    ctx = OperationContext(scope=admin.scope, actor="tester", permissions=admin.permissions - {"invoice.add_invoice"})
    assert isinstance(refused(quote, ctx), PermissionDenied)


def test_a_quote_of_another_business_is_not_found(hub_b):
    quote = accepted()
    with use_hub(hub_b), pytest.raises(NotFound):
        convert(quote, ctx_for(scope=B), **TAX_DATA)
    assert stored(quote).status == "accepted"
