"""A customer whose personal data is erased (GDPR): the log of the emails of their invoices keeps no address, neither the
customer's (one sent from an address of the business's own, or from ERPlora's before only people of the business were
taken) nor that of the person of the business who forwarded it."""

import pytest
from django.core import mail

from apps.invoice import events
from apps.invoice.models import Invoice
from apps.invoice.services import emails as service
from apps.invoice.tests.conftest import A, HUB_DB, deliver, run
from apps.invoice.tests.emailed import ANA, LUIS, asked, emails, kept, owner, send
from apps.invoice.tests.manual import manual
from base import business_mail

__all__ = ["owner", "send"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "owner")]


#: The email on Ana López's card, the customer's own.
CARD = "ana.lopez@cliente.example"
CITAS = "citas@salon.example"


@pytest.fixture
def ana(customer):
    return customer("Ana López", email=CARD, tax_id="12345678Z", address="Calle Luna 3")


@pytest.fixture
def own_mailbox(monkeypatch):
    """An address of the business's own the person may send from, and the letters handed to the app that keeps it."""
    sent = []
    monkeypatch.setattr(business_mail, "senders", lambda ctx: [business_mail.Sender(CITAS, "email_inbox")])
    monkeypatch.setattr(business_mail, "send_from", lambda scope, address, letter, sent_by: sent.append(letter))
    return sent


def erased(card) -> None:
    run("customer.customer.erase", {"id": str(card.id), "reason": "She asked for it"})
    deliver("customer.customer.erased")


def test_the_addresses_go_and_the_rest_of_the_log_stays(ana, send):
    invoice = manual(customer_id=str(ana.id))
    out = send(invoice, to=LUIS)
    before = Invoice.objects.filter(pk=invoice.id).values().get()
    erased(ana)
    email = kept(out)
    assert (email.to_address, email.status, email.sent_at is not None) == ("", "sent", True)
    assert emails(invoice).customer_email == ""
    assert Invoice.objects.filter(pk=invoice.id).values().get() == before


def test_the_customer_s_address_of_one_sent_from_an_address_of_the_business_goes_too(ana, own_mailbox, send):
    out = send(manual(customer_id=str(ana.id)), send_from=CITAS)
    assert [letter.to for letter in own_mailbox] == [CARD]
    erased(ana)
    assert (kept(out).to_address, kept(out).status) == ("", "sent")


def test_the_emails_of_another_customer_keep_theirs(ana, customer, own_mailbox, send):
    luis = customer("Luis Gil", email="luis.gil@cliente.example", tax_id="87654321X", address="Calle Sol 1")
    to_the_team = send(manual(customer_id=str(luis.id)), to=LUIS)
    to_the_customer = send(manual(customer_id=str(luis.id)), send_from=CITAS)
    erased(ana)
    assert (kept(to_the_team).to_address, kept(to_the_customer).to_address) == (LUIS, "luis.gil@cliente.example")


def test_one_that_had_not_left_is_told_as_not_sent(ana):
    out = asked(manual(customer_id=str(ana.id)), to=ANA)
    erased(ana)
    service.deliver(A, out.id)
    # With no address left, ERPlora's address has nobody of the business to take it to.
    assert (kept(out).status, kept(out).error_code, mail.outbox) == ("failed", "invoice.email_not_a_member", [])


def test_a_second_notice_changes_nothing(ana, send):
    send(manual(customer_id=str(ana.id)), to=ANA)
    erased(ana)
    assert deliver("customer.customer.erased").forgotten == 0


def test_it_is_the_reaction_to_customers():
    assert events.REACTIONS["customer.customer.erased"] == "invoice.email.forget_customer"
