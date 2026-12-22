"""An invoice emailed to its customer, for the tests that need one: asked for, delivered as the Hub delivers it after the
COMMIT, or left to a mail server that fails."""

import smtplib
import uuid

import pytest
from django.core.mail.backends.locmem import EmailBackend

from apps.invoice.models import InvoiceEmail
from apps.invoice.tests.conftest import A, run
from base import business_mail
from base.models import Hub
from base.tenancy.context import current_alias

SEND = "invoice.email.send"
LIST = "invoice.email.list"
OWNER = "olga@example.com"
#: Two people of the business, who forward what ERPlora's address sends them.
ANA, LUIS = "ana@example.com", "luis@example.com"
#: An address of the business's own, kept by the email inbox.
CITAS = "citas@salon.example"


def owned(email: str = OWNER, scope=A, team: tuple[str, ...] = (ANA, LUIS)) -> None:
    """The business of ``scope`` belongs to the account of ``email`` and has the people of ``team``, as erplora.com's
    photo says."""
    owner = {"user_id": "1", "role": "hub_owner", "email": email, "name": "Olga"}
    people = [
        {"user_id": str(number), "role": "hub_employee", "email": address, "name": address.split("@")[0].title()}
        for number, address in enumerate(team, start=2)
    ]
    Hub.objects.filter(slug=scope.key).update(state={"members": [owner, *people]})


@pytest.fixture
def owner(in_business_a):
    owned()


@pytest.fixture
def send(django_capture_on_commit_callbacks):
    """``send(answer, ctx, **more)``: the email of that invoice, asked for and, after the COMMIT, delivered."""

    def ask(answer, ctx=None, **more):
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            return run(SEND, {"invoice_id": str(answer.id), **more}, ctx)

    return ask


def asked(answer, ctx=None, **more):
    """Asked for, with its COMMIT still to come."""
    return run(SEND, {"invoice_id": str(answer.id), **more}, ctx)


def emails(answer, ctx=None):
    """What the invoice's screen reads of its emails."""
    return run(LIST, {"invoice_id": str(answer.id)}, ctx)


def kept(out) -> InvoiceEmail:
    return InvoiceEmail.objects.get(pk=out.id)


def key() -> str:
    return str(uuid.uuid4())


def mail_server_fails(monkeypatch, failure: Exception | None = None) -> None:
    def refuse(self, messages):
        raise failure or smtplib.SMTPServerDisconnected("gone")

    monkeypatch.setattr(EmailBackend, "send_messages", refuse)


@pytest.fixture
def mailbox(monkeypatch):
    """The business's own addresses (EMAIL_INBOX-F20), as the business's mail would answer: who may send from which, and
    the letters handed to the app that keeps them, or why one was not taken (``refuse``)."""
    state = {"senders": [business_mail.Sender(CITAS, "email_inbox")], "refuse": "", "sent": []}

    def handed(scope, address, letter, sent_by):
        if state["refuse"]:
            raise business_mail.NotSent(state["refuse"])
        state["sent"].append((scope, address, letter, sent_by))

    monkeypatch.setattr(business_mail, "senders", lambda ctx: list(state["senders"]))
    monkeypatch.setattr(business_mail, "send_from", handed)
    return state
