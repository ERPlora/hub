"""Why a message was not delivered, as the thread reads it (WHATSAPP_INBOX-F34): always in the Hub's words and the
reader's language, never Meta's or erplora.com's text in English, which stays on the row for support."""

import pytest
from django.utils import translation

from apps.whatsapp_inbox.models.conversations import Message
from apps.whatsapp_inbox.queries.reasons import SEND_REFUSED_CODE
from apps.whatsapp_inbox.tests.conftest import HUB_DB, NOW, conv, ctx_for, receive, run, system

pytestmark = HUB_DB


def failed(code: str, said: str) -> Message:
    """A message the Hub sent that Meta reports as not delivered, with its code and its own words."""
    receive("wamid.IN")
    message = Message.objects.create(
        conversation=conv(), direction="outbound", origin="hub", status="sent", wa_message_id="wamid.OUT", sent_at=NOW
    )
    system(
        "whatsapp_inbox.message.update_status",
        {"wa_message_id": "wamid.OUT", "status": "failed", "error": {"code": code, "message": said}},
    )
    return message


def shown(message: Message, language: str) -> dict:
    with translation.override(language):
        rows = run(
            "whatsapp_inbox.message.list", {"id": str(message.conversation_id)}, ctx_for(language=language)
        ).rows
    [row] = [row for row in rows if row.id == message.id]
    return {"status": row.status, "code": row.error_code, "reason": row.error_message}


@pytest.mark.parametrize(
    ("code", "meta_said", "language", "words"),
    [
        (
            "131026",
            "Message undeliverable",
            "en",
            "The customer's number cannot receive WhatsApp messages: they may not have WhatsApp or may need to "
            "update it.",
        ),
        (
            "131026",
            "Message undeliverable",
            "es",
            "El número del cliente no puede recibir mensajes de WhatsApp: puede que no tenga WhatsApp o que tenga "
            "que actualizarlo.",
        ),
        (
            "131047",
            "Re-engagement message",
            "es",
            "Han pasado más de 24 horas desde el último mensaje del cliente: WhatsApp solo deja escribirle con una "
            "plantilla aprobada.",
        ),
        (
            "131049",
            "This message was not delivered to maintain healthy ecosystem engagement.",
            "en",
            "Meta did not deliver it so that the customer does not get too many marketing messages. Try again "
            "later.",
        ),
        (
            "131049",
            "This message was not delivered to maintain healthy ecosystem engagement.",
            "es",
            "Meta no lo ha entregado para que el cliente no reciba demasiados mensajes de marketing. Vuelve a "
            "intentarlo más tarde.",
        ),
    ],
)
def test_a_reason_meta_gives_for_not_delivering_is_said_in_the_hub_s_words(code, meta_said, language, words):
    message = failed(code, meta_said)
    assert shown(message, language) == {"status": "failed", "code": code, "reason": words}
    assert Message.objects.get(pk=message.id).error_message == meta_said


@pytest.mark.parametrize(
    ("language", "words"),
    [
        ("en", "Meta did not deliver the message. If it happens again, contact support."),
        ("es", "Meta no ha entregado el mensaje. Si vuelve a pasar, contacta con el soporte."),
    ],
)
def test_a_reason_of_meta_s_the_hub_has_no_name_for_is_a_general_sentence_without_meta_s_text(language, words):
    message = failed("131000", "Something went wrong")
    assert shown(message, language) == {"status": "failed", "code": "131000", "reason": words}


@pytest.mark.parametrize(
    ("language", "words"), [("en", "erplora.com did not send the message."), ("es", "erplora.com no ha enviado el mensaje.")]
)
def test_a_refusal_of_erplora_com_the_hub_has_no_name_for_is_said_without_its_text(language, words):
    receive("wamid.IN")
    message = Message.objects.create(
        conversation=conv(),
        direction="outbound",
        origin="hub",
        status="failed",
        error_code=SEND_REFUSED_CODE,
        error_message="(#131030) Recipient phone number not in allowed list",
        sent_at=NOW,
    )
    assert shown(message, language)["reason"] == words


def test_a_delivered_message_has_no_reason():
    message = failed("131026", "Message undeliverable")
    Message.objects.filter(pk=message.id).update(status="delivered", error_code="", error_message="")
    assert shown(message, "es")["reason"] == ""
