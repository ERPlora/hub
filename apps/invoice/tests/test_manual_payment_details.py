"""The payment details of a manual invoice (INVOICE-F03, INVOICE-F27): the business's unless the invoice says its own or
none, kept with it and by the full invoice that replaces its ticket (INVOICE-F05), printed on its A4 page, its PDF and its
email next to its due date, and nothing VeriFactu declares. The records are sealed in VeriFactu's testing environment and
never sent: nothing here leaves the machine."""

import datetime as dt

import pytest
from django.core import mail
from pydantic import ValidationError

from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import A, HUB_DB, fields, run
from apps.invoice.tests.emailed import ANA, owner, send
from apps.invoice.tests.manual import HUNDRED, LINE, NOON, RECIPIENT, line, manual, page, stored
from apps.invoice.tests.printed import text, words
from apps.invoice.tests.test_withholding_verifactu import undone
from base.models import Hub

__all__ = ["owner", "send"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

IBAN = "ES91 2100 0418 4502 0005 1332"
COMPACT = "ES9121000418450200051332"
GERMAN = "DE89 3704 0044 0532 0130 00"


def business_details(**data) -> None:
    run("invoice.payment_details.update", {"payment_method": "Bank transfer", "payment_iban": IBAN, **data})


def details(answer) -> tuple[str, str]:
    return answer.payment_method, answer.payment_iban


def kept(answer) -> tuple[str, str]:
    invoice = stored(answer)
    return invoice.payment_method, invoice.payment_iban


def ticket(**more):
    """A receipt issued by hand, in TICKET."""
    return run("invoice.invoice.create", {"series_code": "TICKET", "lines": [LINE], **more})


def full_invoice(receipt):
    """The full invoice that replaces ``receipt``, for Talleres Pérez."""
    return run("invoice.invoice.substitute", {"number": receipt.number, **RECIPIENT}).invoice


# What an invoice carries


def test_an_invoice_takes_the_business_s_payment_details():
    business_details()
    answer = manual()
    assert details(answer) == ("Bank transfer", IBAN)
    assert kept(answer) == ("Bank transfer", COMPACT)


def test_a_business_without_them_issues_invoices_without_them():
    assert details(manual()) == ("", "")


def test_an_invoice_says_its_own_and_an_empty_one_leaves_it_without():
    business_details()
    assert details(manual(payment_method="Cash", payment_iban="")) == ("Cash", "")
    assert details(manual(payment_iban=GERMAN.lower())) == ("Bank transfer", GERMAN)
    assert details(manual(payment_method="")) == ("", IBAN)


def test_changing_the_business_s_details_leaves_the_issued_invoices_as_they_were():
    business_details()
    issued = manual()
    business_details(payment_method="Bizum", payment_iban="")
    assert details(run("invoice.invoice.get", {"invoice_id": str(issued.id)})) == ("Bank transfer", IBAN)
    assert details(manual()) == ("Bizum", "")


def test_an_iban_that_is_not_valid_is_refused_under_its_field_and_nothing_is_issued():
    with pytest.raises(ValidationError) as refused:
        manual(payment_iban="ES91 2100 0418 4502 0005 1333")
    assert fields(refused.value) == {"payment_iban"}
    assert not Invoice.objects.exists()


def test_a_ticket_charged_at_the_till_carries_none(charge, product):
    business_details()
    product()
    sale = charge("paid-at-the-till")
    ticket = run("invoice.invoice.by_source", {"sale_id": str(sale.id)}).invoice
    assert details(ticket) == ("", "")


# What the full invoice of a ticket carries


def test_the_full_invoice_of_a_ticket_keeps_the_ticket_s_payment_details_not_the_business_s_of_today(at):
    at(NOON)
    business_details()
    receipt = ticket(due_date="2026-12-24")
    business_details(payment_method="Bizum", payment_iban="")
    full = full_invoice(receipt)
    assert (full.invoice_type, full.due_date, *details(full)) == ("F3", dt.date(2026, 12, 24), "Bank transfer", IBAN)
    assert kept(full) == ("Bank transfer", COMPACT)


def test_the_full_invoice_of_a_ticket_that_says_its_own_or_none_says_the_same():
    business_details()
    assert details(full_invoice(ticket(payment_method="Cash", payment_iban=""))) == ("Cash", "")
    assert details(full_invoice(ticket(payment_method="", payment_iban=GERMAN))) == ("", GERMAN)
    assert details(full_invoice(ticket(payment_method="", payment_iban=""))) == ("", "")


def test_the_full_invoice_of_a_ticket_charged_at_the_till_carries_none(charge, product):
    business_details()
    product()
    sale = charge("paid-at-the-till")
    receipt = run("invoice.invoice.by_source", {"sale_id": str(sale.id)}).invoice
    assert details(full_invoice(receipt)) == ("", "")


# Where they are printed


def test_its_page_says_them_after_its_due_date(at):
    at(NOON)
    business_details()
    html = page(manual(due_date="2026-12-10"))
    assert html.index("Due date") < html.index("Payment method") < html.index("Bank transfer") < html.index(IBAN)


def test_a_page_without_them_says_nothing_of_them():
    html = page(manual())
    assert "Payment method" not in html
    assert "IBAN" not in html


def test_the_page_of_the_full_invoice_of_a_ticket_says_them():
    business_details()
    html = page(full_invoice(ticket()))
    assert html.index("Payment method") < html.index("Bank transfer") < html.index(IBAN)


def test_its_pdf_says_them():
    business_details()
    pdf = run("invoice.invoice.pdf", {"invoice_id": str(manual().id)})
    said = words(text(pdf))
    assert said["iban"] == 1
    assert said["es91"] == 1


@pytest.mark.usefixtures("owner")
def test_its_email_says_them_after_its_due_date_in_the_business_s_language(at, send):
    at(NOON)
    Hub.objects.filter(slug=A.key).update(language="es")
    business_details(payment_method="Transferencia bancaria")
    send(manual(due_date="2026-12-10"), to=ANA)
    [message] = mail.outbox
    assert f"Vencimiento: 10/12/2026\nForma de pago: Transferencia bancaria\nIBAN: {IBAN}\n" in message.body


@pytest.mark.usefixtures("owner")
def test_an_email_without_them_says_nothing_of_them(send):
    send(manual(), to=ANA)
    [message] = mail.outbox
    assert "Payment method" not in message.body
    assert "IBAN" not in message.body


# What VeriFactu declares


def test_the_record_of_an_invoice_is_the_same_with_them_and_without_them(at):
    at(NOON)
    plain = undone(lambda: manual(lines=[HUNDRED, line(3333, "10")]))
    assert not Invoice.objects.exists()
    business_details()
    carried = undone(lambda: manual(lines=[HUNDRED, line(3333, "10")]))
    assert carried == plain
    assert len(plain["fingerprint"]) == 64


def test_the_record_of_the_full_invoice_of_a_ticket_is_the_same_with_them_and_without_them(at):
    at(NOON)
    plain = undone(lambda: full_invoice(ticket()))
    business_details()
    carried = undone(lambda: full_invoice(ticket()))
    assert carried == plain
    assert plain["invoice_type"] == "F3"
