"""A text copied from a PDF carries U+0002 where the PDF split a word at the end of a line, and no XML document may
hold it: the invoice is issued and declared as if it were not there, whichever way the text came in."""

import pytest

from apps.customer.models import Customer
from apps.inventory.models import Product
from apps.invoice.models import Invoice, Issuer, Quote, QuoteLine
from apps.invoice.tests.conftest import HUB_DB, run
from apps.invoice.tests.manual import LINE, RECIPIENT, manual, stored
from apps.invoice.tests.quoted import decide, make_quote
from apps.invoice.tests.quoted import stored as stored_quote
from apps.verifactu.models.records import Record

pytestmark = [HUB_DB, pytest.mark.usefixtures("nothing_leaves")]

PASTED, CLEAN = "Placa elec\x02trónica", "Placa electrónica"
RECIPIENT_PASTED = {
    "customer_name": "Talleres Pé\x02rez SL",
    "customer_tax_id": "B12345\x02674",
    "customer_address": "Calle\x02 Luna 3",
}


def declared(answer) -> Record:
    assert answer.verifactu_status == "sealed"
    return Record.objects.get(invoice_id=answer.id)


def recipient_of(invoice) -> dict:
    return {field: getattr(invoice, field) for field in RECIPIENT}


def test_a_manual_invoice_with_pasted_texts_is_issued_without_them(issuer):
    answer = manual(
        lines=[{**LINE, "description": PASTED}],
        notes="Gra\x02cias\nHasta pronto",
        blocks=[{"kind": "text", "title": "Condi\x02ciones", "body": "Pago\x02 a 30 días"}],
        **RECIPIENT_PASTED,
    )
    invoice = stored(answer)
    assert recipient_of(invoice) == RECIPIENT
    assert [line.description for line in invoice.lines.all()] == [CLEAN]
    assert invoice.notes == "Gracias\nHasta pronto"
    assert "\x02" not in str([list(block.values()) for block in invoice.blocks])
    record = declared(answer)
    assert (record.description, record.recipient_name) == (CLEAN, RECIPIENT["customer_name"])


def test_a_quote_keeps_its_pasted_texts_without_them(issuer):
    quote = stored_quote(make_quote(customer_name="Refor\x02mas", lines=[{**LINE, "description": PASTED}]))
    assert (quote.customer_name, quote.lines.get().description) == ("Reformas", CLEAN)


def test_an_accepted_quote_saved_with_them_is_invoiced(issuer):
    # Quotes and cards saved before the texts were cleaned on the way in still hold the character.
    card = Customer.objects.create(
        name="Pérez", company_name="Talleres Pé\x02rez SL", tax_id="B12345\x02674", address="Calle\x02 Luna 3"
    )
    quote = make_quote(customer_id=str(card.id), lines=[LINE])
    decide("accept", quote)
    Quote.objects.filter(pk=quote.id).update(customer_name="Talleres Pé\x02rez SL", notes="Gra\x02cias")
    QuoteLine.objects.filter(quote_id=quote.id).update(description=PASTED)
    run("invoice.quote.convert", {"number": quote.number})
    invoice = stored_quote(quote).invoices.get()
    assert recipient_of(invoice) == RECIPIENT
    assert (invoice.notes, invoice.lines.get().description) == ("Gracias", CLEAN)
    assert Record.objects.get(invoice_id=invoice.id).description == CLEAN


def test_a_ticket_saved_with_them_is_replaced_by_its_full_invoice(issuer):
    ticket = stored(run("invoice.invoice.create", {"series_code": "TICKET", "lines": [LINE]}))
    type(ticket).objects.filter(pk=ticket.id).update(description=PASTED)
    ticket.lines.update(description=PASTED)
    answer = run("invoice.invoice.substitute", {"number": ticket.number, **RECIPIENT}).invoice
    assert declared(answer).description == CLEAN
    assert stored(answer).lines.get().description == CLEAN


def test_an_issuer_saved_with_them_declares_its_invoices(issuer):
    Issuer.objects.update(legal_name="Academia\x02 Lema")
    assert declared(manual()).issuer_name == "Academia Lema"


def test_a_sale_charged_to_a_card_saved_with_them_gets_its_invoice(issuer, product, charge):
    # The name of what was sold is not declared, but the document prints it.
    product()
    Product.objects.update(name="Cham\x02pú")
    card = Customer.objects.create(
        name="Talleres Pé\x02rez SL", tax_id="B12345\x02674", address="Calle\x02 Luna 3"
    )
    charge(document_type="invoice", customer_id=str(card.id))
    invoice = Invoice.objects.get()
    assert recipient_of(invoice) == RECIPIENT
    assert invoice.lines.get().description == "Champú"
    assert Record.objects.get(invoice_id=invoice.id).recipient_name == RECIPIENT["customer_name"]
