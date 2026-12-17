"""The chat page's reads: whose page it is, and the messages of the conversation its key opens."""

import uuid

import pytest
from live.errors import NotFound
from live.operations import INTERNAL, get

from apps.chat.keys import key_for
from apps.chat.models import Message, Settings
from apps.chat.queries import public
from apps.chat.schemas import NoIn
from apps.chat.schemas.public import PublicMessagesIn, PublicMessagesOut, PublicPageOut
from base import custom_domains
from base.operations import privacy_policy_url
from control.models.hubs import Hub

from .conftest import HUB_DB, A, Browser, named, run, visitor

pytestmark = HUB_DB

CARMEN = "carmen@correo.example"
OTHER_DEVICE = "198.51.100.9"


@pytest.mark.parametrize(
    ("name", "input", "output"),
    [
        ("chat.public.page", NoIn, PublicPageOut),
        ("chat.public.messages", PublicMessagesIn, PublicMessagesOut),
    ],
)
def test_declarations(name, input, output):
    op = get(name)
    assert (op.kind, op.permission, op.input, op.output) == ("query", "chat.public", input, output)
    assert op.ai_spec() == INTERNAL


def answered(conversation_id, text: str = "Sí, a las 10", **fields) -> Message:
    return Message.objects.create(
        conversation_id=conversation_id, author="team", author_name="Marta", text=text, client_key=uuid.uuid4(), **fields
    )


# chat.public.page


def test_the_page_says_whose_it_is_that_it_is_open_and_that_the_website_shows_no_button_until_switched_on():
    named("Salón Aurora")
    page = run("chat.public.page", ctx=visitor())
    assert (page.business_name, page.privacy_policy_url) == ("Salón Aurora", privacy_policy_url())
    assert (page.open, page.website_button, page.website_url) == (True, False, "")


def published(monkeypatch, domain: str = ""):
    """A visitor of the chat page of A, whose website is published, on its own ``domain`` too when given."""
    monkeypatch.setattr(public, "website_enabled", lambda request: True)
    Hub.objects.filter(slug=A.key).update(custom_domain=domain)
    custom_domains.forget()
    ctx = visitor()
    ctx.request.hub = Hub.objects.get(slug=A.key)
    return ctx


def test_the_page_leads_back_to_the_published_website_at_the_root_of_the_business_s_address(monkeypatch):
    assert run("chat.public.page", ctx=published(monkeypatch)).website_url == "/"


def test_the_page_leads_back_to_the_website_on_the_business_s_own_domain_while_it_is_served_there(monkeypatch):
    page = run("chat.public.page", ctx=published(monkeypatch, "salon-aurora.example"))
    assert page.website_url == "https://salon-aurora.example/"


def test_the_website_shows_the_button_of_an_open_chat_that_wants_it():
    Settings.objects.create(website_button=True)
    assert run("chat.public.page", ctx=visitor()).website_button is True


def test_a_closed_chat_shows_no_website_button():
    Settings.objects.create(is_open=False, website_button=True)
    page = run("chat.public.page", ctx=visitor())
    assert (page.open, page.website_button) == (False, False)


# chat.public.messages


def test_the_key_of_a_conversation_reads_its_messages():
    sent = Browser().send("¿Tenéis hueco el sábado?", email=CARMEN)
    answered(Message.objects.get().conversation_id)
    page = Browser(address=OTHER_DEVICE).call("chat.public.messages", {"key": sent.key})
    assert [(m.author, m.author_name, m.text) for m in page.messages] == [
        ("customer", "", "¿Tenéis hueco el sábado?"),
        ("agent", "Marta", "Sí, a las 10"),
    ]
    assert page.has_more is False


def test_a_key_that_opens_nothing_reads_nothing_and_says_so_in_the_visitor_s_language():
    Browser().send(email=CARMEN)
    with pytest.raises(NotFound) as refused:
        Browser(language="es").call("chat.public.messages", {"key": key_for(uuid.uuid7(), CARMEN)})
    assert refused.value.code == "chat.conversation_not_found"
    assert refused.value.message == "Este enlace ya no abre ninguna conversación. Puedes empezar otra."
