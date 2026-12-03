"""What a document keeps of the sale it comes from (INVOICE-F01, F02, F03, F05, F07–F10): the sale's number, who
charged it and the staff record it was attributed to, copied when the document is issued, so the document itself says
whose sale it was. A rectifying invoice and the full invoice that replaces a ticket keep their original's; a document
issued by hand keeps none. Real charges, voids and refunds made with the till's own operations, no mocks."""

import uuid

import pytest

from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import HUB_DB, ctx_for, run
from apps.invoice.tests.manual import RECIPIENT, manual
from apps.sale.models.sales import Sale

pytestmark = HUB_DB

#: The staff record the sales of these tests are attributed to.
SERVED_BY = uuid.UUID("01900000-0000-7000-8000-00000000a7a0")
NO_SALE = ("", "", None)


def kept(document) -> tuple:
    found = Invoice.objects.get(pk=document.id)
    return found.origin, found.sold_by, found.staff_id


def of_sale(sale: Sale) -> tuple:
    return sale.number, "ana", SERVED_BY


@pytest.fixture
def shelf(product):
    product("Shampoo", "SHA", 1210, "product.generic")


@pytest.fixture
def sold(shelf):
    """``sold(key, **more)``: a sale Ana charges by card, attributed to the staff record :data:`SERVED_BY`."""

    def make(key: str = "origin-0001", **more) -> Sale:
        data = {
            "idempotency_key": key,
            "lines": [{"product": "SHA"}],
            "payments": [{"method": "card"}],
            "staff_id": str(SERVED_BY),
            **more,
        }
        return Sale.objects.get(pk=run("sale.sale.complete", data, ctx_for(actor="ana")).id)

    return make


def document_of(sale: Sale, source_type: str = Invoice.Source.SALE) -> Invoice:
    return Invoice.objects.get(source_sale_id=sale.id, source_type=source_type)


def test_a_ticket_keeps_its_sales_number_who_charged_it_and_who_it_was_attributed_to(issuer, sold):
    sale = sold()
    ticket = document_of(sale)
    assert ticket.invoice_type == "F2"
    assert kept(ticket) == of_sale(sale)


def test_a_full_invoice_charged_to_a_customer_keeps_them_as_well(issuer, sold):
    sale = sold(document_type="invoice", **RECIPIENT)
    invoice = document_of(sale)
    assert invoice.invoice_type == "F1"
    assert kept(invoice) == of_sale(sale)


def test_a_sale_issued_later_by_someone_else_keeps_who_charged_it(sold):
    sale = sold()
    assert not Invoice.objects.filter(source_sale_id=sale.id).exists()
    run("invoice.issuer.update", {"legal_name": "Peluquería Ana SL", "tax_id": "B12345674", "address": "Calle Mayor 1"})
    run("invoice.invoice.create_from_sale", {"sale_id": str(sale.id)}, ctx_for(actor="marta"))
    ticket = document_of(sale)
    assert ticket.created_by == "marta"
    assert kept(ticket) == of_sale(sale)


def test_a_manual_invoice_keeps_no_sale(issuer):
    assert kept(manual(ctx_for(actor="ana"))) == NO_SALE


def test_the_rectifying_invoice_of_a_void_keeps_its_sales_whoever_voids_it(issuer, sold):
    sale = sold()
    run("sale.sale.void", {"sale_id": str(sale.id), "reason": "Wrong table"}, ctx_for(actor="marta"))
    rectifying = document_of(sale, Invoice.Source.VOID)
    assert (rectifying.invoice_type, rectifying.created_by) == ("R5", "marta")
    assert kept(rectifying) == of_sale(sale)


def test_the_rectifying_invoice_of_a_refund_keeps_its_sales(issuer, sold):
    sale = sold()
    payment = sale.payments.get()
    refund = {"sale_id": str(sale.id), "reason": "Broken", "allocations": [{"payment_id": str(payment.id), "amount": 500}]}
    run("sale.sale.refund", refund, ctx_for(actor="marta"))
    rectifying = Invoice.objects.get(source_type=Invoice.Source.REFUND)
    assert rectifying.rectifies_id == document_of(sale).id
    assert kept(rectifying) == of_sale(sale)


def test_a_ticket_rectified_by_hand_passes_its_sale_on(issuer, sold):
    sale = sold()
    ticket = document_of(sale)
    rectifying = run("invoice.invoice.rectify", {"number": ticket.number, "reason": "Wrong price"}).invoice
    assert kept(rectifying) == of_sale(sale)


def test_the_full_invoice_that_replaces_a_ticket_passes_its_sale_on(issuer, sold):
    sale = sold()
    full = run("invoice.invoice.substitute", {"number": document_of(sale).number, **RECIPIENT}).invoice
    assert full.invoice_type == "F3"
    assert kept(full) == of_sale(sale)


def test_a_manual_invoice_rectified_by_hand_keeps_no_sale(issuer):
    original = manual()
    rectifying = run("invoice.invoice.rectify", {"number": original.number, "reason": "Wrong price"}).invoice
    assert kept(rectifying) == NO_SALE
