"""A sale's receipt emailed from the assistant's chat (SALE-F45): what leaves cannot be called back, so its card says
which document goes, of whom and for how much, and to which address, and asks to type a word; what the send would refuse
draws no card."""

import pytest
from django.core import mail

from apps.invoice.tests.emailed import ANA, CITAS, mailbox, owned
from apps.sale.models.receipt_emails import ReceiptEmail
from apps.sale.models.sales import FiscalStatus, Sale
from apps.sale.tests.conftest import HUB_DB, ctx_for
from apps.sale.tests.test_receipt_emails import SEND, owner
from apps.sale.tests.test_receipt_pdf import bar, charge
from base import assistant
from base.tenancy.context import current_alias
from base.tests.test_assistant_asks import offered_to
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to
from base.tests.test_services_assistant import call

__all__ = ["bar", "mailbox", "owner"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("bar", "owner")]

CUSTOMER = "ana.lopez@cliente.example"
RECIPIENT = {"customer_name": "Javier Gomez Ruiz", "customer_tax_id": "76543210S", "customer_address": "Calle Real 2"}


@pytest.fixture
def me():
    return ctx_for("hub_employee", actor="tester", language="es")


def asked_of(me, **arguments) -> dict:
    return turn_as(me, call(SEND, arguments))


def answered(me, plan: dict, **more) -> dict:
    return yes_to(plan, turn_of=lambda *calls, decision: turn_as(me, *calls, decision=decision), **more)


def said(fields: list[dict]) -> list[tuple]:
    return [(field["label"], field["value"]) for field in fields]


def test_its_card_says_the_document_its_customer_its_total_and_the_address_before_anything_leaves(
    me, django_capture_on_commit_callbacks
):
    sale = charge(document_type="invoice", **RECIPIENT)

    plan = asked_of(me, sale=sale.number, to=ANA)

    card = plan["confirm"]
    assert (card["risk"], card["confirm_word"]) == ("high", "CONFIRMAR")
    assert ("Enviar a", ANA) in said(card["fields"])
    assert said(card["preview"]) == [
        ("Documento", f"Factura {sale.invoice_number}"),
        ("Cliente", "Javier Gomez Ruiz"),
        ("Total", sale.total),
    ]
    assert (ReceiptEmail.objects.count(), mail.outbox) == (0, [])

    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        done = answered(me, plan)
    assert [(ran["name"], ran["outcome"]) for ran in done["executed"]] == [(SEND, "ok")]
    assert [message.to for message in mail.outbox] == [[ANA]]


def test_a_receipt_without_a_customer_says_its_number_and_its_total(me):
    sale = charge()

    preview = said(asked_of(me, sale=sale.number, to=ANA)["confirm"]["preview"])

    assert [pair for pair in preview if pair[1]] == [("Documento", f"Tique {sale.invoice_number}"), ("Total", sale.total)]


def test_the_word_typed_wrong_sends_nothing(me):
    answered(me, asked_of(me, sale=charge().number, to=ANA), typed="no")

    assert (ReceiptEmail.objects.count(), mail.outbox) == (0, [])


def test_from_the_businesss_own_address_its_card_says_it_too(me, mailbox):
    card = asked_of(me, sale=charge().number, to=CUSTOMER, send_from=CITAS)["confirm"]

    assert {("Enviar a", CUSTOMER), ("Enviar desde", CITAS)} <= set(said(card["fields"]))


def test_from_erploras_address_to_somebody_outside_draws_no_card(me):
    no_card_but_the_model_hears(asked_of(me, sale=charge().number, to=CUSTOMER), "invalid_payload")


def test_without_the_owners_email_draws_no_card(me):
    owned(email="")

    no_card_but_the_model_hears(asked_of(me, sale=charge().number, to=ANA), "sale.email_no_reply")


def test_with_its_fiscal_document_pending_draws_no_card(me):
    sale = charge()
    Sale.objects.filter(pk=sale.id).update(invoice_status=FiscalStatus.PENDING)

    no_card_but_the_model_hears(asked_of(me, sale=sale.number, to=ANA), "sale.document_pending")


def test_a_sale_the_person_does_not_see_draws_no_card(make_user):
    ana = ctx_for("hub_employee", actor=make_user("ana", role="hub_employee"), language="es")

    no_card_but_the_model_hears(asked_of(ana, sale=charge().number, to=ANA), "sale.sale_not_found")


def test_it_is_offered_in_the_persons_words():
    tools = assistant.tools.catalog(ctx_for("hub_owner", language="es"))
    assert SEND in offered_to(tools, "reenvía al correo de Marta el tique de ayer")
