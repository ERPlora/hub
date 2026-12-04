"""Chat's writes: the settings, and the customer's messages kept in the Email inbox through the public page."""

import base64
import uuid

import pytest
from django.utils import timezone
from live.errors import Conflict, InvalidPayload, NotFound, OperationError, PermissionDenied
from live.operations import get

from apps.chat import events as chat_events
from apps.chat import services
from apps.chat.models import Conversation, Settings
from apps.chat.queries import hash_key, key_for
from apps.chat.schemas import (
    PublicAttachmentIn,
    PublicAttachmentOut,
    PublicSendIn,
    PublicSentOut,
    SettingsIn,
    SettingsOut,
)
from apps.email_inbox.models import Account
from apps.email_inbox.models import Conversation as InboxConversation
from apps.email_inbox.models import Message, OutgoingFile
from apps.email_inbox.tests.conftest import make_account

from .conftest import HUB_DB, HUB_DB_COMMITTED, A, ctx_for, events, named, run, visitor

pytestmark = HUB_DB

CARMEN = {"name": "Carmen Ruiz", "email": "carmen@correo.example"}


def open_chat(address: str = "citas@salonaurora.example") -> Account:
    account = make_account(address)
    Settings.objects.create(account=account)
    return account


def send(text: str = "¿Tenéis hueco el sábado?", ctx=None, client_key=None, **fields) -> PublicSentOut:
    payload = {"text": text, "client_key": str(client_key or uuid.uuid4()), **fields}
    return run("chat.public.send", payload, ctx or visitor())


@pytest.mark.parametrize(
    ("name", "permission", "input", "output"),
    [
        ("chat.settings.update", "chat.manage", SettingsIn, SettingsOut),
        ("chat.public.send", "chat.public", PublicSendIn, PublicSentOut),
        ("chat.public.attachment", "chat.public", PublicAttachmentIn, PublicAttachmentOut),
    ],
)
def test_declarations(name, permission, input, output):
    op = get(name)
    assert (op.kind, op.permission, op.input, op.output) == ("command", permission, input, output)


def test_saving_the_settings_may_run_again_after_a_cut_of_the_database():
    assert get("chat.settings.update").repeatable is True


# chat.settings.update


def test_choosing_the_account_opens_the_chat_and_puts_the_account_first_in_the_inbox():
    account = make_account("citas@salonaurora.example")
    settings = run("chat.settings.update", {"account": "citas@salonaurora.example"})
    assert (settings.account_id, settings.open, settings.website_button) == (account.id, True, True)
    account.refresh_from_db()
    assert account.is_chat is True
    row = Settings.objects.get()
    assert (row.account, row.updated_by) == (account, "tester")
    assert events(chat_events.SETTINGS_UPDATED) == [{"id": str(row.id)}]


def test_changing_the_account_moves_the_inbox_mark():
    first = open_chat("citas@salonaurora.example")
    second = make_account("info@salonaurora.example")
    run("chat.settings.update", {"account": "INFO@salonaurora.example"})
    first.refresh_from_db()
    second.refresh_from_db()
    assert (first.is_chat, second.is_chat) == (False, True)


def test_the_website_button_is_switched_alone():
    account = open_chat()
    settings = run("chat.settings.update", {"website_button": False})
    assert (settings.account_id, settings.website_button) == (account.id, False)


def test_saving_without_a_change_tells_nobody():
    account = open_chat()
    run("chat.settings.update", {"account": account.address, "website_button": True})
    assert events(chat_events.SETTINGS_UPDATED) == []


def test_an_account_no_longer_connected_is_not_chosen():
    make_account().delete()
    with pytest.raises(Conflict) as refused:
        run("chat.settings.update", {"account": "citas@salon.example"})
    assert refused.value.code == "chat.account_gone"
    assert not Settings.objects.exists()


def test_only_whoever_manages_the_chat_changes_it():
    with pytest.raises(PermissionDenied):
        run("chat.settings.update", {"website_button": False}, ctx_for("hub_manager"))


# chat.public.send: the first message


def test_the_first_message_starts_a_chat_conversation_in_the_chats_account():
    named("Salón Aurora")
    account = open_chat()
    sent = send(**CARMEN)
    inbox = InboxConversation.objects.get()
    assert (inbox.account, inbox.channel) == (account, "chat")
    assert (inbox.contact_name, inbox.contact_address) == ("Carmen Ruiz", "carmen@correo.example")
    assert inbox.subject == "Chat with Salón Aurora"
    assert inbox.reply_footer == f"Continue in the chat: http://testserver/p/{A.key}/chat#{sent.key}"
    message = Message.objects.get()
    assert (message.direction, message.origin, message.text) == ("inbound", "chat", "¿Tenéis hueco el sábado?")
    chat = Conversation.objects.get()
    assert (chat.inbox_conversation, chat.token_hash, chat.language) == (inbox, hash_key(sent.key), "en")
    assert events(chat_events.CONVERSATION_STARTED) == [{"id": str(chat.id), "conversation_id": str(inbox.id)}]
    assert sent.message.model_dump(exclude={"created_at"}) == {
        "id": message.id,
        "author": "customer",
        "author_name": "Carmen Ruiz",
        "text": "¿Tenéis hueco el sábado?",
        "attachments": [],
    }


def test_the_first_message_speaks_the_visitors_language():
    named("Salón Aurora")
    open_chat()
    sent = send(ctx=visitor(language="es"), **CARMEN)
    inbox = InboxConversation.objects.get()
    assert inbox.subject == "Chat con Salón Aurora"
    assert inbox.reply_footer.startswith("Seguir en el chat: ")
    assert inbox.reply_footer.endswith(f"#{sent.key}")
    assert Conversation.objects.get().language == "es"


def test_a_retry_of_the_first_message_gives_the_same_key_and_keeps_it_once():
    open_chat()
    client_key = uuid.uuid4()
    first = send(client_key=client_key, **CARMEN)
    again = send(client_key=client_key, **CARMEN)
    assert again.key == first.key == key_for(client_key)
    assert (Conversation.objects.count(), Message.objects.count()) == (1, 1)
    assert len(events(chat_events.CONVERSATION_STARTED)) == 1


def test_a_business_without_a_name_starts_a_chat_with_no_name():
    named("")
    open_chat()
    send(**CARMEN)
    assert InboxConversation.objects.get().subject == "Chat"


def test_the_first_message_needs_a_name_and_an_email():
    open_chat()
    with pytest.raises(InvalidPayload) as refused:
        send()
    assert set(refused.value.fields) == {"name", "email"}
    assert not InboxConversation.objects.exists()


def test_a_closed_chat_takes_no_message():
    with pytest.raises(Conflict) as refused:
        send(**CARMEN)
    assert refused.value.code == "chat.closed"


# chat.public.send: the next messages


def test_the_next_messages_go_in_the_same_conversation_with_their_files():
    open_chat()
    first = send(**CARMEN)
    photo = {"name": "referencia.jpg", "content_type": "image/jpeg", "data": "aGk="}
    sent = send("Me gustaría un tono parecido.", key=first.key, attachments=[photo])
    assert InboxConversation.objects.count() == 1
    [file] = sent.message.attachments
    assert (file.name, file.content_type, file.size) == ("referencia.jpg", "image/jpeg", 2)
    assert sent.key == first.key


def test_a_conversation_stays_in_its_account_when_the_chat_changes_account():
    first_account = open_chat()
    first = send(**CARMEN)
    run("chat.settings.update", {"account": make_account("info@salonaurora.example").address})
    send("¿Y el domingo?", key=first.key)
    assert set(Message.objects.values_list("account", flat=True)) == {first_account.id}


def test_a_key_that_opens_nothing_takes_no_message():
    open_chat()
    with pytest.raises(NotFound):
        send(key="x" * 43)


# chat.public.send: the limits


def test_a_device_that_writes_too_much_waits(monkeypatch):
    monkeypatch.setattr(services, "VISITOR_MESSAGES", 2)
    open_chat()
    first = send(**CARMEN)
    send("Dos", key=first.key)
    with pytest.raises(OperationError) as refused:
        send("Tres", key=first.key)
    assert (refused.value.status, refused.value.code) == (429, "chat.too_many_messages")
    assert Message.objects.count() == 2
    send("Otro dispositivo", ctx=visitor(address="198.51.100.9"), **CARMEN)


def test_a_device_starts_few_conversations_an_hour(monkeypatch):
    monkeypatch.setattr(services, "VISITOR_CONVERSATIONS", 1)
    open_chat()
    send(**CARMEN)
    with pytest.raises(OperationError) as refused:
        send(**CARMEN)
    assert refused.value.code == "chat.too_many_messages"


def test_a_business_flooded_with_messages_waits(monkeypatch):
    monkeypatch.setattr(services, "BUSINESS_MESSAGES", 1)
    open_chat()
    send(**CARMEN)
    with pytest.raises(OperationError) as refused:
        send(ctx=visitor(address="198.51.100.9"), **CARMEN)
    assert (refused.value.status, refused.value.code) == (429, "chat.busy")


# chat.public.attachment: the file is brought apart from the operation, so these tests commit what they write.


def a_file_of_the_chat(key: str) -> tuple[str, str]:
    """A photo the customer just sent, still only in the Hub's copy (the mailbox does not have its email yet)."""
    account = make_account()
    inbox = InboxConversation.objects.create(account=account, contact_address="carmen@correo.example", channel="chat")
    file_id = str(uuid.uuid7())
    files = [{"id": file_id, "name": "referencia.jpg", "content_type": "image/jpeg", "size": 5, "content_id": "", "part": ""}]
    message = Message.objects.create(
        account=account, conversation=inbox, message_id="c1@salon.example", direction="inbound", origin="chat",
        sent_at=timezone.now(), attachments=files,
    )
    OutgoingFile.objects.create(
        id=file_id, account=account, message=message, name="referencia.jpg", content_type="image/jpeg", size=5,
        content=b"\xff\xd8JPG",
    )
    Conversation.objects.create(inbox_conversation=inbox, token_hash=hash_key(key), language="es")
    return file_id, str(inbox.id)


@HUB_DB_COMMITTED
def test_a_file_of_the_conversation_is_brought_for_its_key():
    file_id, _inbox = a_file_of_the_chat("k" * 43)
    got = run("chat.public.attachment", {"key": "k" * 43, "attachment_id": file_id}, visitor())
    assert (got.filename, got.content_type, base64.b64decode(got.content_base64)) == (
        "referencia.jpg",
        "image/jpeg",
        b"\xff\xd8JPG",
    )


@HUB_DB_COMMITTED
def test_a_file_is_brought_only_for_the_key_of_its_conversation():
    file_id, _inbox = a_file_of_the_chat("k" * 43)
    with pytest.raises(NotFound):
        run("chat.public.attachment", {"key": "x" * 43, "attachment_id": file_id}, visitor())
