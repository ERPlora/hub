"""«Send from» (EMAIL_INBOX-F20) for a sale's receipt (SALE-F45): emailed from an address of the business's own that an
app keeps (the email inbox), to the customer's address, instead of from ERPlora's to one of the business's people. The
business's mail is replaced here by what it would answer: which addresses the person may send from and what became of
the letter handed to that app."""

import pytest
from django.core import mail
from live.errors import Conflict, InvalidPayload

from apps.invoice.tests.emailed import CITAS, mailbox, owned
from apps.sale.queries.receipt_emails import REASONS
from apps.sale.tests.conftest import HUB_DB, A, run
from apps.sale.tests.test_receipt_emails import asked, kept, owner, send
from apps.sale.tests.test_receipt_pdf import bar, charge
from base import business_mail, throttle

__all__ = ["bar", "mailbox", "owner", "send"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("bar", "owner", "mailbox")]

CUSTOMER = "ana.lopez@cliente.example"


def listed(sale):
    return run("sale.email.list", {"sale_id": str(sale.id)})


def test_the_window_offers_the_addresses_the_reader_may_send_from():
    assert listed(charge()).senders == [CITAS]


def test_without_any_it_offers_none(mailbox):
    mailbox["senders"] = []

    assert listed(charge()).senders == []


def test_it_leaves_from_the_address_chosen_to_the_customer_with_its_pdf_and_never_as_erplora(mailbox, customer, send):
    card = customer("Ana López", email=CUSTOMER)

    out = send(charge(customer_id=str(card.id)), to=CUSTOMER, send_from="Citas@Salon.example")

    [(scope, address, letter, sent_by)] = mailbox["sent"]
    assert (scope, address, sent_by) == (A, CITAS, "tester")
    assert (letter.to, letter.reply_to, letter.key, letter.content_type) == (CUSTOMER, "", out.id, "application/pdf")
    assert letter.content.startswith(b"%PDF")
    assert mail.outbox == []
    assert (kept(out).status, kept(out).send_from, kept(out).to_address) == ("sent", CITAS, CUSTOMER)


def test_an_owner_without_an_email_does_not_stop_it(send):
    owned(email="")

    assert kept(send(charge(), to=CUSTOMER, send_from=CITAS)).status == "sent"


def test_it_does_not_count_against_erploras_hourly_mail(monkeypatch, send):
    monkeypatch.setattr(throttle, "allow", lambda *args, **kwargs: pytest.fail("counted against ERPlora's mail"))

    assert kept(send(charge(), to=CUSTOMER, send_from=CITAS)).status == "sent"


def test_an_address_the_person_may_not_send_from_is_refused_in_its_field():
    with pytest.raises(InvalidPayload) as refused:
        asked(charge(), to=CUSTOMER, send_from="otra@salon.example")

    assert refused.value.fields == {"send_from": "You cannot send from that address."}


@pytest.mark.parametrize(
    ("refusal", "code"),
    [
        (business_mail.PASSWORD_REJECTED, "sale.email_password_rejected"),
        (business_mail.SIGNED_OUT, "sale.email_signed_out"),
    ],
)
def test_an_address_that_no_longer_lets_in_sends_nothing_and_says_why(mailbox, refusal, code):
    mailbox["senders"] = [business_mail.Sender(CITAS, "email_inbox", refusal)]

    with pytest.raises(Conflict) as refused:
        asked(charge(), to=CUSTOMER, send_from=CITAS)

    assert (refused.value.code, refused.value.message) == (code, str(REASONS[code]))


def test_the_reasons_of_an_address_of_the_business_s_own_are_said_as_an_invoice_s():
    assert str(REASONS["sale.email_signed_out"]) == (
        "The address it was to be sent from lost its permission at Microsoft. Sign in with Microsoft again in the "
        "email inbox's Settings and send it again."
    )


@pytest.mark.parametrize(
    ("why", "code"),
    [
        (business_mail.REFUSED, "sale.email_refused"),
        (business_mail.UNAVAILABLE, "sale.email_unavailable"),
        (business_mail.PASSWORD_REJECTED, "sale.email_password_rejected"),
        (business_mail.SIGNED_OUT, "sale.email_signed_out"),
    ],
)
def test_what_the_account_s_server_did_not_take_is_told_as_any_email(mailbox, send, why, code):
    mailbox["refuse"] = why

    out = send(charge(), to=CUSTOMER, send_from=CITAS)

    assert (kept(out).status, kept(out).error_code) == ("failed", code)
    assert listed(kept(out).sale).emails[0].reason == str(REASONS[code])


def test_without_it_the_receipt_still_goes_only_to_someone_of_the_business(mailbox):
    with pytest.raises(InvalidPayload) as refused:
        asked(charge(), to=CUSTOMER)

    assert set(refused.value.fields) == {"to"}
    assert mailbox["sent"] == []
