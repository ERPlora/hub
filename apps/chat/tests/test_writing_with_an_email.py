"""Writing on the chat page with an email that already has its conversation with the business, without its key (CHAT-F06,
F11): the message goes in that conversation as any other of the customer's, but whoever wrote it gets neither its key
nor anything of it. The conversation's link goes to that email after the COMMIT, at most once an hour, unless its
customer stopped the emails; the page hears the same either way."""

import base64
import re
import uuid

import pytest
from django.conf import settings
from django.core import mail
from live.context import system_context
from live.errors import NotFound, OperationError, PermissionDenied
from live.live_registry import live_registry
from live.operations import get

from apps.chat import events
from apps.chat.keys import hash_key, key_for
from apps.chat.models import Attachment, Conversation, Message
from apps.chat.queries import reply_emails
from base import business_mail
from base.models import Hub

from .conftest import NOON, A, Browser, HUB_DB, key_of, mail_server, minutes, named, run, team
from .conftest import events as recorded

pytestmark = HUB_DB

CARMEN = "carmen@correo.example"
BASE = f"https://{A.key}.{settings.HUB_BASE_DOMAIN}/chat"
OTHER_DEVICE = "198.51.100.9"
PHOTO = {"name": "color.jpg", "content_type": "image/jpeg", "data": base64.b64encode(b"\xff\xd8JPG").decode()}


@pytest.fixture
def salon(in_business_a):
    named("Peluquería Ana")


def started(language: str = "es") -> Conversation:
    """Carmen's conversation, started from her own browser."""
    Browser(language=language).send("Hola", email=CARMEN)
    return Conversation.objects.get()


def from_another_browser(text: str = "¿Me reserváis el sábado?", email: str = CARMEN.upper(), **fields):
    """A message with Carmen's email from a browser that does not have her conversation's key."""
    return Browser(language="en", address=OTHER_DEVICE).send(text, email=email, **fields)


def answer(chat: Conversation, text: str):
    return run("chat.message.send", {"conversation_id": str(chat.id), "text": text, "client_key": str(uuid.uuid4())}, team())


def link(chat: Conversation) -> str:
    return f"{BASE}/{key_of(chat)}"


# ── The message ────────────────────────────────────────────────────────────────────────────────────────────────────


def test_the_message_goes_in_the_email_s_conversation_and_its_writer_gets_nothing_of_it():
    chat = started()

    sent = from_another_browser()

    assert (sent.key, sent.message) == ("", None)
    assert Conversation.objects.get() == chat
    assert list(chat.messages.order_by("created_at").values_list("text", flat=True)) == ["Hola", "¿Me reserváis el sábado?"]


def test_it_is_one_more_message_of_the_customer_that_reopens_the_conversation_and_lets_the_team_answer_again():
    chat = started()
    Conversation.objects.filter(pk=chat.pk).update(status="closed", unread_since=None, replies_in_a_row=3)

    from_another_browser("Otra pregunta")

    chat.refresh_from_db()
    message = Message.objects.get(text="Otra pregunta")
    assert (chat.status, chat.unread_since, chat.replies_in_a_row) == ("open", message.created_at, 0)
    assert chat.last_message_preview == "Otra pregunta"
    assert recorded(events.MESSAGE_RECEIVED)[-1] == {"id": str(message.id), "conversation_id": str(chat.id)}
    assert len(recorded(events.CONVERSATION_STARTED)) == 1


@pytest.mark.usefixtures("hub_files")
def test_its_files_go_in_the_conversation_too():
    chat = started()

    from_another_browser("", attachments=[PHOTO])

    assert Attachment.objects.get().message.conversation == chat


def test_a_retry_gets_the_same_answer_and_writes_nothing_twice(clock, after_commit, salon):
    chat = started()
    payload = {"text": "¿Seguís ahí?", "email": CARMEN, "client_key": str(uuid.uuid4())}
    browser = Browser(address=OTHER_DEVICE)

    first = after_commit(lambda: browser.call("chat.public.send", payload))
    again = after_commit(lambda: browser.call("chat.public.send", payload))

    assert (first.key, first.message, again.key, again.message) == ("", None, "", None)
    assert (chat.messages.count(), len(mail.outbox)) == (2, 1)


def test_a_retry_with_a_key_that_is_not_its_conversation_s_gets_nothing_of_it():
    chat = started()
    own = Browser(address=OTHER_DEVICE).send("Soy Luis", email="luis@correo.example").key
    payload = {"text": "¿Qué me dijisteis?", "email": CARMEN, "client_key": str(uuid.uuid4())}
    impostor = Browser(address=OTHER_DEVICE)
    impostor.call("chat.public.send", payload)

    for key in ("anything", own, key_for(uuid.uuid7(), CARMEN)):
        again = impostor.call("chat.public.send", {**payload, "key": key})
        assert (again.key, again.message) == ("", None)
    owner = Browser().call("chat.public.send", {**payload, "key": key_of(chat)})
    assert (owner.key, owner.message.text) == (key_of(chat), "¿Qué me dijisteis?")


def test_an_email_whose_capitals_the_database_lowers_otherwise_still_has_one_conversation(clock, after_commit, salon):
    first = Browser().send("Hola", email="carmen@İSTANBUL.com.tr")

    sent = after_commit(lambda: from_another_browser("Otra vez", email="CARMEN@İSTANBUL.COM.TR"))

    chat = Conversation.objects.get()
    assert (sent.key, chat.messages.count()) == ("", 2)
    [email] = mail.outbox
    assert email.body.splitlines()[1] == f"{BASE}/{first.key}"
    assert chat.token_hash == hash_key(first.key)


def test_a_blocked_email_is_refused_under_its_field_as_before():
    started()
    run("chat.conversation.block", {"conversation_id": str(Conversation.objects.get().id)}, team())

    with pytest.raises(OperationError) as refused:
        from_another_browser()

    assert (refused.value.status, refused.value.code, set(refused.value.fields)) == (403, "chat.blocked", {"email"})
    assert Message.objects.count() == 1


# ── The link, by email ─────────────────────────────────────────────────────────────────────────────────────────────


def test_the_link_goes_to_the_email_after_the_commit_in_the_conversation_s_language(clock, after_commit, salon):
    chat = started()

    after_commit(from_another_browser)

    [email] = mail.outbox
    assert (email.to, email.from_email, email.reply_to) == ([CARMEN], settings.DEFAULT_FROM_EMAIL, [])
    assert email.subject == "Tu conversación con Peluquería Ana"
    assert email.body.splitlines() == [
        "Has escrito en el chat de Peluquería Ana con este correo. Sigue la conversación aquí:",
        link(chat),
        "",
        "Si no has sido tú, no tienes que hacer nada.",
        f"Dejar de recibir estos correos: {link(chat)}?emails=off",
    ]
    message = Message.objects.get(text="¿Me reserváis el sábado?")
    assert email.extra_headers["Message-ID"].startswith(f"<{message.id}@")
    assert Conversation.objects.get().link_emailed_at == NOON


def test_an_english_conversation_gets_it_in_english(clock, after_commit, salon):
    chat = started(language="en")

    after_commit(from_another_browser)

    [email] = mail.outbox
    assert email.subject == "Your conversation with Peluquería Ana"
    assert email.body.splitlines()[:4] == [
        "You wrote in Peluquería Ana's chat with this email. Continue the conversation here:",
        link(chat),
        "",
        "If it was not you, there is nothing you need to do.",
    ]


def test_the_link_goes_once_an_hour_at_most(clock, after_commit, salon):
    started()

    after_commit(lambda: from_another_browser("Uno"))
    clock(NOON + minutes(59))
    after_commit(lambda: from_another_browser("Dos"))
    assert len(mail.outbox) == 1

    clock(NOON + minutes(60))
    after_commit(lambda: from_another_browser("Tres"))
    assert len(mail.outbox) == 2


def test_an_email_that_stopped_the_emails_gets_no_link_and_its_writer_hears_the_same(clock, after_commit, salon):
    Conversation.objects.filter(pk=started().pk).update(unsubscribed_at=NOON - minutes(10))

    sent = after_commit(from_another_browser)

    assert (sent.key, sent.message, mail.outbox) == ("", None, [])
    assert Conversation.objects.get().link_emailed_at is None


def test_a_demo_sends_no_link(clock, after_commit, salon):
    started()
    Hub.objects.filter(slug=A.key).update(is_demo=True)

    sent = after_commit(from_another_browser)

    assert (sent.key, mail.outbox) == ("", [])


def test_a_link_the_mail_server_could_not_take_is_sent_again_as_an_answer_s_email_is(
    clock, after_commit, salon, monkeypatch
):
    started()
    handed = mail_server(monkeypatch, business_mail.UNAVAILABLE)

    after_commit(from_another_browser)
    message = Message.objects.get(text="¿Me reserváis el sábado?")
    assert (mail.outbox, message.email_status) == ([], "queued")

    clock(NOON + reply_emails.RETRY)
    after_commit(lambda: run("chat.reply_email.run", {}, system_context(A)))
    assert [letter.key for letter in handed] == [message.id, message.id]
    assert len(mail.outbox) == 1


# ── Nothing of the conversation for whoever does not hold its key ──────────────────────────────────────────────────


def no_key_of_hers() -> str:
    """A key as the Hub signs them, but of Carmen's email in another business."""
    return key_for(uuid.uuid7(), CARMEN)


@pytest.mark.usefixtures("hub_files")
def test_whoever_writes_with_another_s_email_reads_nothing_of_their_conversation_and_its_owner_reads_it_all(
    clock, after_commit, salon
):
    Browser().send("Este es el color", email=CARMEN, attachments=[PHOTO])
    chat = Conversation.objects.get()
    answer(chat, "Lo tenemos")
    impostor = Browser(address=OTHER_DEVICE)

    sent = after_commit(lambda: impostor.send("¿Qué me dijisteis?", email=" Carmen@Correo.example"))

    assert (sent.key, sent.message) == ("", None)
    photo = Attachment.objects.get()
    with pytest.raises(NotFound):
        impostor.call("chat.public.messages", {"key": no_key_of_hers()})
    with pytest.raises(NotFound):
        impostor.call("chat.public.attachment", {"key": no_key_of_hers(), "attachment_id": str(photo.id)})
    with pytest.raises(NotFound):
        impostor.call("chat.public.set_emails", {"key": no_key_of_hers(), "emails": False})
    for name in [name for name in live_registry.subscribable if name.startswith("chat.")]:
        op = get(name)
        payload = {"conversation_id": str(chat.id)} if "conversation_id" in op.input.model_fields else {}
        with pytest.raises(PermissionDenied):
            run(name, payload, impostor.ctx())

    [email] = mail.outbox
    [key] = re.findall(rf"{re.escape(BASE)}/([\w-]+)$", email.body, flags=re.MULTILINE)
    owner = Browser(address="192.0.2.44")
    texts = [message.text for message in owner.call("chat.public.messages", {"key": key}).messages]
    assert texts == ["Este es el color", "Lo tenemos", "¿Qué me dijisteis?"]
    file = owner.call("chat.public.attachment", {"key": key, "attachment_id": str(photo.id)})
    assert file.filename == "color.jpg"
