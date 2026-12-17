"""«Send from» an account of the inbox (EMAIL_INBOX-F20), from end to end: Invoicing emails an invoice through the
business's mail, which hands it to the inbox; it leaves by the account's own server, as a new email of the account whose
conversation gets the customer's reply, and Invoicing tells how it ended as with any email. Against the fake mail
servers and the real Invoicing."""

import uuid

import pytest
from django.apps import apps as django_apps

from apps.email_inbox import credentials
from apps.email_inbox.models import Conversation, Message
from apps.email_inbox.services import sending
from apps.email_inbox.tests.fake_mail import fake_mail, fake_mail_certificate
from apps.email_inbox.tests.fake_microsoft import fake_microsoft
from apps.invoice.models import InvoiceEmail
from apps.invoice.tests.conftest import ISSUER
from apps.invoice.tests.manual import manual
from base import business_mail
from base.models import Membership
from base.tenancy.context import current_alias

from .conftest import HUB_DB, as_person, make_account, make_microsoft_account, run

__all__ = ["fake_mail", "fake_mail_certificate", "fake_microsoft"]

pytestmark = HUB_DB

ADDRESS = "citas@salon.example"
PASSWORD = "app-password"
ANA = "ana@cliente.example"


@pytest.fixture
def luis(make_user):
    run("invoice.issuer.update", ISSUER)
    return make_user("luis", role=Membership.Role.ADMIN, first_name="Luis", last_name="Gil")


@pytest.fixture
def citas(fake_mail, luis):
    fake_mail.add_user(ADDRESS, PASSWORD)
    return make_account(
        ADDRESS, people=(luis.person,), password_token=credentials.seal(PASSWORD), **fake_mail.account_fields(ADDRESS)
    )


@pytest.fixture
def emailed(luis, django_capture_on_commit_callbacks):
    def send(**more):
        invoice = manual()
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            out = run("invoice.email.send", {"invoice_id": str(invoice.id), "to": ANA, **more}, as_person(luis, "hub_admin"))
        return InvoiceEmail.objects.get(pk=out.id)

    return send


def test_invoicing_offers_the_accounts_the_person_writes_from(citas, luis):
    invoice = manual()

    listed = run("invoice.email.list", {"invoice_id": str(invoice.id)}, as_person(luis, "hub_admin"))

    assert listed.senders == [ADDRESS]


def test_an_invoice_leaves_from_the_account_and_starts_its_conversation(citas, emailed, fake_mail):
    email = emailed(send_from=ADDRESS)

    [taken] = fake_mail.received
    assert taken.login == ADDRESS
    assert taken.message["From"].addresses[0].display_name == "Luis Gil"
    assert [part.get_content_type() for part in taken.message.iter_attachments()] == ["application/pdf"]
    message = Message.objects.get(send_key=email.id)
    assert (message.status, message.direction, message.origin, message.in_sent_folder) == ("sent", "outbound", "hub", True)
    conversation = Conversation.objects.get(pk=message.conversation_id)
    assert (conversation.account, conversation.contact_address, conversation.status) == (citas, ANA, "open")
    assert (email.status, email.send_from, email.error_code) == ("sent", ADDRESS, "")


def test_what_the_accounts_server_refuses_is_told_by_invoicing_and_the_inbox(citas, emailed, fake_mail):
    fake_mail.reject_recipient(ANA)

    email = emailed(send_from=ADDRESS)

    assert (email.status, email.error_code) == ("failed", "invoice.email_refused")
    message = Message.objects.get(send_key=email.id)
    assert (message.status, message.error_code) == ("failed", "email_inbox.refused")


def test_a_server_that_does_not_answer_leaves_it_unsent_in_both_never_sent_later(citas, emailed):
    citas.smtp_port = 1
    citas.save()

    email = emailed(send_from=ADDRESS)

    assert (email.status, email.error_code) == ("failed", "invoice.email_unavailable")
    message = Message.objects.get(send_key=email.id)
    assert (message.status, message.error_code, message.next_attempt_at) == ("failed", "email_inbox.no_answer", None)


def test_a_password_the_server_no_longer_accepts(citas, emailed, fake_mail):
    fake_mail.refuse_smtp_login("535 5.7.8 Username and Password not accepted")

    email = emailed(send_from=ADDRESS)

    assert (email.status, email.error_code) == ("failed", "invoice.email_password_rejected")
    citas.refresh_from_db()
    assert citas.status == "password_rejected"


def test_a_microsoft_account_that_lost_its_permission_asks_to_sign_in_with_microsoft_again(fake_microsoft, luis, emailed):
    make_microsoft_account(fake_microsoft.grant(ADDRESS), people=(luis.person,))
    fake_microsoft.revoke()

    email = emailed(send_from=ADDRESS)

    assert (email.status, email.error_code) == ("failed", "invoice.email_signed_out")
    listed = run("invoice.email.list", {"invoice_id": str(email.invoice_id)}, as_person(luis, "hub_admin", language="es"))
    assert listed.emails[0].reason == (
        "La dirección desde la que se iba a enviar ha perdido el permiso de Microsoft. Vuelve a iniciar sesión con "
        "Microsoft en los Ajustes de la Bandeja de correo y vuelve a enviarlo."
    )


@pytest.mark.parametrize(
    ("stopped", "why"),
    [
        (lambda **given: make_microsoft_account("grant", **given), business_mail.SIGNED_OUT),
        (lambda **given: make_account(ADDRESS, **given), business_mail.PASSWORD_REJECTED),
    ],
    ids=["microsoft-signs-in-again", "password-is-corrected"],
)
def test_a_letter_handed_to_an_account_that_already_stopped_says_what_that_account_needs(luis, stopped, why):
    stopped(people=(luis.person,), status="password_rejected")
    letter = business_mail.Letter(
        to=ANA,
        subject="Factura",
        body="Hola",
        key=uuid.uuid7(),
        filename="factura.pdf",
        content=b"%PDF-1.7",
        content_type="application/pdf",
    )

    with pytest.raises(business_mail.NotSent) as refused:
        sending.send_letter(as_person(luis, "hub_admin"), ADDRESS, letter)

    assert refused.value.code == why


def test_the_business_mail_offers_the_accounts_with_why_one_does_not_send(make_user):
    reader = make_user("eva")
    make_account("citas@salon.example", people=(reader.person,))
    make_account("info@salon.example", people=(reader.person,), status="password_rejected")
    make_microsoft_account("grant", "reservas@salon.example", people=(reader.person,), status="password_rejected")
    inbox = django_apps.get_app_config("email_inbox")

    assert inbox.mail_senders(as_person(reader)) == [
        ("citas@salon.example", ""),
        ("info@salon.example", business_mail.PASSWORD_REJECTED),
        ("reservas@salon.example", business_mail.SIGNED_OUT),
    ]
    assert inbox.mail_senders(as_person(reader, role="hub_accountant")) == []
