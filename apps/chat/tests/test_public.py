"""The chat page's own reads and writes besides the message: whose page it is, the device's conversations and their
messages, the link of an email that gives a device its conversation, and what the page showed of the answers."""

import datetime as dt
import uuid

import pytest
from django.utils import timezone
from live.errors import NotFound
from live.operations import INTERNAL, get

from apps.chat.keys import COOKIE_AGE, key_for
from apps.chat.models import Conversation, DeviceConversation, Message, Settings
from apps.chat.schemas import NoIn
from apps.chat.schemas.messages import MessagesIn, MessagesOut
from apps.chat.schemas.public import (
    PublicConversationsOut,
    PublicOpenIn,
    PublicOpenOut,
    PublicPageOut,
    PublicReadIn,
    PublicReadOut,
)
from base.operations import privacy_policy_url

from .conftest import HUB_DB, Browser, kept_cookie, named, run, visitor

pytestmark = HUB_DB

CARMEN = "carmen@correo.example"
OTHER_DEVICE = "198.51.100.9"


@pytest.mark.parametrize(
    ("name", "kind", "input", "output"),
    [
        ("chat.public.page", "query", NoIn, PublicPageOut),
        ("chat.public.conversations", "query", NoIn, PublicConversationsOut),
        ("chat.public.messages", "query", MessagesIn, MessagesOut),
        ("chat.public.open", "command", PublicOpenIn, PublicOpenOut),
        ("chat.public.read", "command", PublicReadIn, PublicReadOut),
    ],
)
def test_declarations(name, kind, input, output):
    op = get(name)
    assert (op.kind, op.permission, op.input, op.output) == (kind, "chat.public", input, output)
    assert op.ai_spec() == INTERNAL


def answered(conversation_id, text: str = "Sí, a las 10", **fields) -> Message:
    return Message.objects.create(
        conversation_id=conversation_id, author="team", author_name="Marta", text=text, client_key=uuid.uuid4(), **fields
    )


# chat.public.page


def test_the_page_says_whose_it_is_and_that_it_is_open():
    named("Salón Aurora")
    page = run("chat.public.page", ctx=visitor())
    assert (page.business_name, page.privacy_policy_url) == ("Salón Aurora", privacy_policy_url())
    assert (page.open, page.website_button, page.website_url) == (True, True, "")


def test_a_closed_chat_shows_no_website_button():
    Settings.objects.create(is_open=False)
    page = run("chat.public.page", ctx=visitor())
    assert (page.open, page.website_button) == (False, False)


def test_the_website_shows_the_button_of_an_open_chat_that_wants_it():
    Settings.objects.create(website_button=False)
    assert run("chat.public.page", ctx=visitor()).website_button is False


# chat.public.conversations


def test_a_browser_never_seen_has_no_conversations_and_gets_no_cookie():
    ctx = visitor()
    assert run("chat.public.conversations", ctx=ctx).conversations == []
    assert kept_cookie(ctx) is None


def test_a_device_sees_its_conversations_the_newest_message_first():
    browser = Browser()
    first = browser.send("Primera", email=CARMEN)
    second = browser.send("Segunda", email=CARMEN)
    browser.send("Otra vez la primera", conversation_id=str(first.conversation_id))
    rows = browser.call("chat.public.conversations").conversations
    assert [(row.id, row.last_message_preview) for row in rows] == [
        (first.conversation_id, "Otra vez la primera"),
        (second.conversation_id, "Segunda"),
    ]


def test_giving_the_same_email_elsewhere_shows_nothing_of_the_others():
    Browser().send(email=CARMEN)
    elsewhere = Browser(address=OTHER_DEVICE)
    elsewhere.send(email=CARMEN)
    assert len(elsewhere.call("chat.public.conversations").conversations) == 1


def test_coming_back_remembers_the_device_six_months_more():
    browser = Browser()
    browser.send(email=CARMEN)
    ctx = browser.ctx()
    run("chat.public.conversations", ctx=ctx)
    assert kept_cookie(ctx) == (browser.device, COOKIE_AGE)


# chat.public.messages


def test_a_device_reads_the_messages_of_its_conversation():
    browser = Browser()
    sent = browser.send("¿Tenéis hueco el sábado?", email=CARMEN)
    answered(sent.conversation_id)
    page = browser.call("chat.public.messages", {"conversation_id": str(sent.conversation_id)})
    assert [(m.author, m.author_name, m.text) for m in page.messages] == [
        ("customer", "", "¿Tenéis hueco el sábado?"),
        ("agent", "Marta", "Sí, a las 10"),
    ]
    assert page.has_more is False


def test_another_device_reads_nothing_of_it():
    sent = Browser().send(email=CARMEN)
    with pytest.raises(NotFound) as refused:
        Browser(address=OTHER_DEVICE).call("chat.public.messages", {"conversation_id": str(sent.conversation_id)})
    assert refused.value.code == "chat.conversation_not_found"


# chat.public.open


def test_an_email_s_link_gives_a_new_browser_its_conversation():
    sent = Browser().send(email=CARMEN)
    elsewhere = Browser(address=OTHER_DEVICE)
    opened = elsewhere.call("chat.public.open", {"key": key_for(sent.conversation_id)})
    assert opened.conversation_id == sent.conversation_id
    assert elsewhere.device
    assert [row.id for row in elsewhere.call("chat.public.conversations").conversations] == [sent.conversation_id]
    elsewhere.call("chat.public.open", {"key": key_for(sent.conversation_id)})
    assert DeviceConversation.objects.filter(conversation_id=sent.conversation_id).count() == 2


def test_a_link_that_opens_nothing_says_so_in_the_visitor_s_language():
    with pytest.raises(NotFound) as refused:
        Browser(language="es").call("chat.public.open", {"key": key_for(uuid.uuid7())})
    assert refused.value.code == "chat.conversation_not_found"
    assert refused.value.message == "Este enlace ya no abre ninguna conversación. Puedes empezar otra."


# chat.public.read


def test_what_the_page_showed_is_kept_and_never_goes_back():
    browser = Browser()
    sent = browser.send(email=CARMEN)
    conversation = str(sent.conversation_id)
    later = timezone.now() - dt.timedelta(minutes=1)
    earlier = later - dt.timedelta(minutes=5)
    assert browser.call("chat.public.read", {"conversation_id": conversation, "until": later.isoformat()}).seen_until == later
    browser.call("chat.public.read", {"conversation_id": conversation, "until": earlier.isoformat()})
    assert Conversation.objects.get().customer_seen_at == later


def test_the_page_shows_nothing_written_after_now():
    browser = Browser()
    sent = browser.send(email=CARMEN)
    tomorrow = timezone.now() + dt.timedelta(days=1)
    seen = browser.call("chat.public.read", {"conversation_id": str(sent.conversation_id), "until": tomorrow.isoformat()})
    assert seen.seen_until <= timezone.now()


def test_another_device_marks_nothing():
    sent = Browser().send(email=CARMEN)
    with pytest.raises(NotFound):
        Browser(address=OTHER_DEVICE).call(
            "chat.public.read", {"conversation_id": str(sent.conversation_id), "until": timezone.now().isoformat()}
        )
    assert Conversation.objects.get().customer_seen_at is None
