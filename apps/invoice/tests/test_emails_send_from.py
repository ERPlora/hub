"""«Send from» (EMAIL_INBOX-F20): an invoice or a quote emailed from an address of the business's own that an app keeps
(the email inbox) instead of ERPlora's. The business's mail is replaced here by what it would answer: which addresses
the person may send from and what became of the letter handed to that app."""

import pytest
from django.core import mail
from live.errors import Conflict, InvalidPayload

from apps.invoice.queries.emails import REASONS
from apps.invoice.tests.conftest import A, HUB_DB, run
from apps.invoice.tests.emailed import ANA, asked, emails, kept, owned, owner, send
from apps.invoice.tests.manual import manual
from apps.invoice.tests.quoted import make_quote
from base import business_mail, throttle
from base.tenancy.context import current_alias

__all__ = ["owner", "send"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "owner")]

CITAS = "citas@salon.example"


@pytest.fixture
def mailbox(monkeypatch):
    """The business's own addresses: who may send from which, and the letters handed to the app that keeps them."""
    state = {"senders": [business_mail.Sender(CITAS, "email_inbox")], "refuse": "", "sent": []}

    def handed(scope, address, letter, sent_by):
        if state["refuse"]:
            raise business_mail.NotSent(state["refuse"])
        state["sent"].append((scope, address, letter, sent_by))

    monkeypatch.setattr(business_mail, "senders", lambda ctx: list(state["senders"]))
    monkeypatch.setattr(business_mail, "send_from", handed)
    return state


def test_the_window_offers_the_addresses_the_reader_may_send_from(mailbox):
    assert emails(manual()).senders == [CITAS]


def test_without_any_it_offers_none(mailbox):
    mailbox["senders"] = []

    assert emails(manual()).senders == []


def test_it_leaves_from_the_address_chosen_with_its_pdf_and_never_as_erplora(mailbox, send):
    invoice = manual()

    out = send(invoice, to=ANA, send_from="Citas@Salon.example")

    [(scope, address, letter, sent_by)] = mailbox["sent"]
    assert (scope, address, sent_by) == (A, CITAS, "tester")
    assert (letter.to, letter.key, letter.content_type) == (ANA, out.id, "application/pdf")
    assert letter.content.startswith(b"%PDF")
    assert mail.outbox == []
    assert (kept(out).status, kept(out).send_from, kept(out).error_code) == ("sent", CITAS, "")


def test_from_the_business_s_own_address_it_goes_to_the_customer_who_is_nobody_of_the_business(mailbox, customer, send):
    card = customer("Ana López", email="ana.lopez@cliente.example")
    invoice = manual(customer_id=str(card.id))

    send(invoice, send_from=CITAS)
    send(invoice, to="compras@cliente.example", send_from=CITAS)

    assert [letter.to for _scope, _address, letter, _sent_by in mailbox["sent"]] == [
        "ana.lopez@cliente.example",
        "compras@cliente.example",
    ]
    assert mail.outbox == []


def test_an_owner_without_an_email_does_not_stop_it(mailbox, send):
    owned(email="")

    out = send(manual(), to=ANA, send_from=CITAS)

    assert kept(out).status == "sent"


def test_it_does_not_count_against_erploras_hourly_mail(mailbox, monkeypatch, send):
    monkeypatch.setattr(throttle, "allow", lambda *args, **kwargs: pytest.fail("counted against ERPlora's mail"))

    assert kept(send(manual(), to=ANA, send_from=CITAS)).status == "sent"


def test_an_address_the_person_may_not_send_from_is_refused_in_its_field(mailbox):
    with pytest.raises(InvalidPayload) as refused:
        asked(manual(), to=ANA, send_from="otra@salon.example")

    assert set(refused.value.fields) == {"send_from"}


def test_an_address_that_no_longer_accepts_its_password_sends_nothing_and_says_why(mailbox):
    mailbox["senders"] = [business_mail.Sender(CITAS, "email_inbox", business_mail.PASSWORD_REJECTED)]

    with pytest.raises(Conflict) as refused:
        asked(manual(), to=ANA, send_from=CITAS)

    assert refused.value.code == "invoice.email_password_rejected"
    assert refused.value.message == str(REASONS["invoice.email_password_rejected"])


def test_an_address_that_lost_its_microsoft_permission_sends_nothing_and_says_to_sign_in_again(mailbox):
    mailbox["senders"] = [business_mail.Sender(CITAS, "email_inbox", business_mail.SIGNED_OUT)]

    with pytest.raises(Conflict) as refused:
        asked(manual(), to=ANA, send_from=CITAS)

    assert refused.value.code == "invoice.email_signed_out"
    assert refused.value.message == (
        "The address it was to be sent from lost its permission at Microsoft. Sign in with Microsoft again in the "
        "email inbox's Settings and send it again."
    )


@pytest.mark.parametrize(
    ("why", "code"),
    [
        (business_mail.REFUSED, "invoice.email_refused"),
        (business_mail.UNAVAILABLE, "invoice.email_unavailable"),
        (business_mail.PASSWORD_REJECTED, "invoice.email_password_rejected"),
        (business_mail.SIGNED_OUT, "invoice.email_signed_out"),
    ],
)
def test_what_the_accounts_server_did_not_take_is_told_as_any_email(mailbox, send, why, code):
    mailbox["refuse"] = why

    out = send(manual(), to=ANA, send_from=CITAS)

    assert (kept(out).status, kept(out).error_code) == ("failed", code)
    assert run("invoice.email.list", {"invoice_id": str(kept(out).invoice_id)}).emails[0].reason == str(REASONS[code])


def test_a_quote_leaves_from_the_address_chosen_too(mailbox, django_capture_on_commit_callbacks):
    quote = make_quote()
    assert run("invoice.quote_email.list", {"quote_id": str(quote.id)}).senders == [CITAS]

    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        out = run("invoice.quote_email.send", {"quote_id": str(quote.id), "to": ANA, "send_from": CITAS})

    [(_scope, address, letter, _sent_by)] = mailbox["sent"]
    assert (address, letter.key, kept(out).status) == (CITAS, out.id, "sent")
