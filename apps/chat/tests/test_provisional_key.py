"""The provisional key: the browser that starts a conversation gets a key of that conversation alone, never its email's,
and chats with it at once, without going to its email first. It opens the conversation, to read and to write, until
the email's link opens it (``chat.public.confirm``) or a message with its email comes from a browser without a valid
key; from then on it opens nothing, as a key that never opened anything, and only the email's link does. It never
stops nor asks for the emails of the conversation: only the email's link does, so whoever starts with another's email
cannot keep its link and the team's answers from reaching that email."""

import base64
import datetime as dt
import uuid

import pytest
from django.core import mail
from live.errors import NotFound

from apps.chat.keys import hash_key, key_for, provisional_key
from apps.chat.models import Attachment, Conversation, Message
from base.operations import hub_id
from base.tenancy.context import use_hub

from .conftest import HUB_DB, NOON, A, B, Browser, key_of, run, team
from .test_writing_with_an_email import salon

#: The fixture of the business's name, from the tests of writing with an email.
__all__ = ["salon"]

pytestmark = HUB_DB

CARMEN = "carmen@correo.example"
OTHER_DEVICE = "198.51.100.9"
PHOTO = {"name": "color.jpg", "content_type": "image/jpeg", "data": base64.b64encode(b"\xff\xd8JPG").decode()}


def started(**fields) -> str:
    """Carmen starts her conversation from her own browser: the key it gets."""
    return Browser().send("Hola", email=CARMEN, **fields).key


def from_another_browser(text: str = "Soy Carmen, desde el móvil", **fields):
    """A message with Carmen's email from a browser without any valid key of her conversation."""
    return Browser(address=OTHER_DEVICE).send(text, email=CARMEN.upper(), **fields)


def confirmed(chat: Conversation) -> None:
    """The chat page opens Carmen's conversation with the link of her emails."""
    Browser(address=OTHER_DEVICE).call("chat.public.confirm", {"key": key_of(chat)})


def read(key: str) -> list[str]:
    return [message.text for message in Browser().call("chat.public.messages", {"key": key}).messages]


def refused(name: str, payload: dict) -> NotFound:
    with pytest.raises(NotFound) as caught:
        Browser().call(name, payload)
    return caught.value


def test_starting_gives_a_key_of_that_conversation_alone_and_never_its_email_s():
    key = started()

    chat = Conversation.objects.get()
    assert key == provisional_key(chat.id)
    assert key != key_of(chat)
    assert (chat.provisional_hash, chat.token_hash) == (hash_key(key), hash_key(key_of(chat)))


@pytest.mark.usefixtures("hub_files")
def test_the_provisional_key_reads_writes_and_brings_the_files_of_its_conversation():
    key = started(attachments=[PHOTO])

    again = Browser().send("¿Y el sábado?", key=key)

    assert again.key == key
    assert read(key) == ["Hola", "¿Y el sábado?"]
    photo = Attachment.objects.get()
    assert Browser().call("chat.public.attachment", {"key": key, "attachment_id": str(photo.id)}).filename == "color.jpg"


def test_the_provisional_key_neither_stops_nor_asks_for_the_emails_and_does_not_say_whether_they_go():
    key = started()
    chat = Conversation.objects.get()

    never = refused("chat.public.set_emails", {"key": key_for(uuid.uuid7(), CARMEN), "emails": False})
    for wanted in (False, True):
        lost = refused("chat.public.set_emails", {"key": key, "emails": wanted})
        assert (lost.status, lost.code, lost.message) == (never.status, never.code, never.message)

    chat.refresh_from_db()
    assert chat.unsubscribed_at is None
    assert Browser().call("chat.public.messages", {"key": key}).emails is None
    assert Browser().call("chat.public.messages", {"key": key_of(chat)}).emails is True
    assert Browser().call("chat.public.set_emails", {"key": key_of(chat), "emails": False}).emails is False


def test_whoever_starts_with_another_s_email_cannot_keep_its_link_from_its_owner(clock, after_commit, salon):
    impostor = Browser(address="192.0.2.66")
    provisional = impostor.send("Hola", email=CARMEN).key
    with pytest.raises(NotFound):
        impostor.call("chat.public.set_emails", {"key": provisional, "emails": False})

    sent = after_commit(lambda: Browser(address=OTHER_DEVICE).send("Soy Carmen, ¿tenéis hueco?", email=CARMEN))

    chat = Conversation.objects.get()
    assert (sent.key, sent.message, chat.provisional_hash) == ("", None, "")
    [email] = mail.outbox
    assert email.to == [CARMEN]
    assert key_of(chat) in email.body


@pytest.mark.usefixtures("hub_files")
@pytest.mark.parametrize("cut", ["the email's link opens it", "the email writes without a key"])
def test_once_cut_the_provisional_key_opens_nothing_and_says_what_a_key_that_never_opened_anything_says(cut):
    key = started(attachments=[PHOTO])
    chat = Conversation.objects.get()
    photo = Attachment.objects.get()

    if cut == "the email's link opens it":
        confirmed(chat)
    else:
        from_another_browser()

    never = refused("chat.public.messages", {"key": key_for(uuid.uuid7(), CARMEN)})
    for name, payload in [
        ("chat.public.messages", {"key": key}),
        ("chat.public.send", {"key": key, "text": "Sigo aquí", "client_key": str(uuid.uuid4())}),
        ("chat.public.attachment", {"key": key, "attachment_id": str(photo.id)}),
        ("chat.public.set_emails", {"key": key, "emails": False}),
        ("chat.public.confirm", {"key": key}),
    ]:
        lost = refused(name, payload)
        assert (lost.status, lost.code, lost.message) == (never.status, never.code, never.message), name
    chat.refresh_from_db()
    assert (chat.provisional_hash, chat.unsubscribed_at) == ("", None)
    assert "Sigo aquí" not in read(key_of(chat))


def test_the_email_s_link_still_opens_it_all_once_the_provisional_key_is_cut():
    started()
    from_another_browser("Soy Carmen, desde el móvil")
    chat = Conversation.objects.get()

    confirmed(chat)

    assert read(key_of(chat)) == ["Hola", "Soy Carmen, desde el móvil"]
    assert Browser().send("Gracias", key=key_of(chat)).key == key_of(chat)


def test_opening_the_conversation_with_its_provisional_key_confirms_nothing():
    key = started()

    Browser().call("chat.public.confirm", {"key": key})

    assert read(key) == ["Hola"]


def test_the_page_reading_every_few_seconds_sees_nothing_after_the_cut_not_even_the_message_that_cut_it():
    key = started()
    assert read(key) == ["Hola"]

    from_another_browser("Soy la dueña de este correo")

    assert refused("chat.public.messages", {"key": key}).code == "chat.conversation_not_found"


def test_the_team_s_answer_cuts_nothing():
    key = started()
    chat = Conversation.objects.get()

    run("chat.message.send", {"conversation_id": str(chat.id), "text": "Sí", "client_key": str(uuid.uuid4())}, team())

    assert read(key) == ["Hola", "Sí"]


# A retry of the first message, whose answer was lost on its way


def test_a_retry_of_the_first_message_gets_the_provisional_key_while_it_holds_and_never_the_email_s(clock):
    payload = {"text": "Hola", "email": CARMEN, "client_key": str(uuid.uuid4())}
    first = Browser().call("chat.public.send", payload)

    again = Browser().call("chat.public.send", payload)
    assert (again.key, again.message.id) == (first.key, first.message.id)
    assert again.key != key_for(hub_id(A), CARMEN)

    clock(NOON + dt.timedelta(minutes=1))
    from_another_browser()
    late = Browser().call("chat.public.send", payload)
    assert (late.key, late.message) == ("", None)
    with_it = Browser().call("chat.public.send", {**payload, "key": first.key})
    assert (with_it.key, with_it.message) == ("", None)


def test_a_retry_with_the_email_s_link_gets_that_same_key_back():
    payload = {"text": "Hola", "email": CARMEN, "client_key": str(uuid.uuid4())}
    Browser().call("chat.public.send", payload)
    chat = Conversation.objects.get()

    again = Browser().call("chat.public.send", {**payload, "key": key_of(chat)})

    assert (again.key, again.message.text) == (key_of(chat), "Hola")


# Another conversation, another business


def test_the_provisional_key_of_an_erased_conversation_does_not_open_the_one_its_email_starts_again():
    old = started()
    Conversation.objects.all().delete()

    new = Browser(address=OTHER_DEVICE).send("Otra vez", email=CARMEN).key

    assert new != old
    assert refused("chat.public.messages", {"key": old}).code == "chat.conversation_not_found"
    assert read(new) == ["Otra vez"]


def test_a_provisional_key_of_one_business_opens_nothing_in_another(hub_b):
    key = started()

    with use_hub(hub_b):
        with pytest.raises(NotFound):
            Browser(scope=B).call("chat.public.messages", {"key": key})
        Browser(scope=B).send("Hola", email=CARMEN)
        assert Message.objects.count() == 1
