"""What the window that emails a sale's receipt reads (SALE-F45): the address it proposes, the one on the card of the
sale's customer, only to whoever may see the customers' contact details, and the emails of the sale as they end, each
failure with its reason in the reader's language."""

import dataclasses

import pytest
from django.utils import translation
from live.errors import NotFound
from live.live_registry import live_registry
from live.operations import get

from apps.invoice.tests.emailed import ANA, mail_server_fails
from apps.sale import events
from apps.sale.queries.receipt_emails import REASONS, reason_of
from apps.sale.tests.conftest import HUB_DB, B, ctx_for, run
from apps.sale.tests.test_receipt_emails import owner, send
from apps.sale.tests.test_receipt_pdf import bar, charge
from base.tenancy.context import use_hub

__all__ = ["bar", "owner", "send"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("bar", "owner")]

LIST = "sale.email.list"


def emails(sale, ctx=None):
    return run(LIST, {"sale_id": str(sale.id)}, ctx)


def without_contact(role: str = "hub_admin"):
    ctx = ctx_for(role)
    return dataclasses.replace(ctx, permissions=ctx.permissions - {"base.view_customer_contact"})


def test_it_proposes_the_email_on_the_card_of_the_sale_s_customer(customer):
    card = customer("Ana López", email=ANA)
    sale = charge(customer_id=str(card.id))
    assert emails(sale).customer_email == ANA


def test_without_a_customer_or_an_email_on_the_card_nothing_is_proposed(customer):
    assert emails(charge()).customer_email == ""
    card = customer("Luis Pérez")
    assert emails(charge("sale-pdf-2", customer_id=str(card.id))).customer_email == ""


def test_the_email_of_a_deleted_card_is_not_proposed(customer):
    card = customer("Ana López", email=ANA)
    sale = charge(customer_id=str(card.id))
    run("customer.customer.delete", {"id": str(card.id)})
    assert emails(sale).customer_email == ""


def test_whoever_may_not_see_the_customers_contact_gets_no_address(customer, send):
    card = customer("Ana López", email=ANA)
    sale = charge(customer_id=str(card.id))
    send(sale)
    seen = emails(sale, without_contact())
    assert (seen.customer_email, [(row.to, row.status) for row in seen.emails]) == (None, [(None, "sent")])
    assert emails(sale).emails[0].to == ANA


def test_the_emails_of_a_sale_come_newest_first_each_with_how_it_ended(monkeypatch, send):
    sale = charge()
    with monkeypatch.context() as failing:
        mail_server_fails(failing)
        failed = send(sale)
    sent = send(sale, to="luis@example.com")
    rows = emails(sale).emails
    assert [(row.id, row.to, row.status) for row in rows] == [(sent.id, "luis@example.com", "sent"), (failed.id, ANA, "failed")]
    assert rows[0].sent_at is not None and rows[0].reason == ""
    assert rows[1].sent_at is None
    assert rows[1].reason == "The email could not be sent right now. Try again in a few minutes."


def test_a_sale_never_sent_has_no_emails():
    assert emails(charge()).emails == []


def test_it_reads_with_the_permission_reprinting_asks():
    assert get(LIST).permission == get("sale.sale.print").permission
    assert get(LIST).expose_api


def test_an_employee_does_not_read_the_emails_of_someone_else_s_sale(make_user):
    sale = charge()
    with pytest.raises(NotFound):
        emails(sale, ctx_for("hub_employee", actor=make_user("ana", role="hub_employee")))


def test_another_business_never_sees_them(hub_b, send):
    sale = charge()
    send(sale)
    with use_hub(hub_b), pytest.raises(NotFound):
        emails(sale, ctx_for(scope=B))


def test_the_window_follows_its_emails_and_the_customer_s_card():
    assert set(live_registry.subscribable[LIST]) >= {
        events.RECEIPT_EMAIL_REQUESTED,
        events.RECEIPT_EMAIL_SENT,
        events.RECEIPT_EMAIL_FAILED,
        "customer.customer.updated",
        "customer.customer.deleted",
        "customer.customer.erased",
        "customer.customer.restored",
    }


def test_the_owner_without_an_email_is_told_how_to_fix_it():
    with translation.override("es"):
        assert reason_of("sale.email_no_reply") == (
            "La cuenta del propietario no tiene un correo para recibir las respuestas del cliente. Añade uno en "
            "erplora.com para enviar los tiques."
        )


CODES = (
    "sale.email_unavailable",
    "sale.email_refused",
    "sale.email_not_a_member",
    "sale.email_unconfirmed",
    "sale.email_password_rejected",
    "sale.email_signed_out",
    "sale.email_no_reply",
    "sale.document_pending",
    "sale.record_unreadable",
    "invoice.pdf_unavailable",
)


def test_every_way_an_email_ends_unsent_has_its_reason():
    assert sorted(REASONS) == sorted(CODES)
    assert reason_of("") == ""
    assert reason_of("another.code") == reason_of("sale.email_unavailable")


@pytest.mark.parametrize("code", CODES)
def test_each_reason_is_said_in_the_reader_s_language(code):
    said = {}
    for language in ("en", "es"):
        with translation.override(language):
            said[language] = reason_of(code)
    assert "" not in said.values() and said["en"] != said["es"]


def test_a_refused_address_and_one_not_confirmed_say_what_to_do():
    with translation.override("en"):
        assert reason_of("sale.email_refused") == "That address does not accept the email. Check it and send it again."
        assert reason_of("sale.email_unconfirmed") == (
            "We could not confirm that the email was sent. Ask the customer before sending it again."
        )

