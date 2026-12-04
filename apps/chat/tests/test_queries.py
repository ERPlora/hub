"""Chat's reads: its settings, the bell's count, and the public page's own reads, the page and the messages."""

import datetime as dt

import pytest
from django.conf import settings as django_settings
from live.errors import NotFound, PermissionDenied
from live.operations import INTERNAL, get

from apps.chat.models import Conversation, Settings
from apps.chat.queries import hash_key
from apps.chat.schemas import ClosedCountOut, NoIn, PublicMessagesIn, PublicMessagesOut, PublicPageOut, SettingsOut
from apps.email_inbox.models import Message
from apps.email_inbox.tests.conftest import make_account, make_conversation, make_message
from base.operations import business_name, privacy_policy_url
from base.tenancy.context import use_hub

from .conftest import HUB_DB, A, B, ctx_for, run, visitor

pytestmark = HUB_DB

KEY = "k" * 43
AT = dt.datetime(2026, 12, 3, 10, 12, tzinfo=dt.UTC)


def chat_conversation(key: str = KEY, contact: str = "carmen@correo.example"):
    inbox = make_conversation(make_account(), contact, contact_name="Carmen Ruiz", channel="chat")
    return Conversation.objects.create(inbox_conversation=inbox, token_hash=hash_key(key), language="es")


@pytest.mark.parametrize(
    ("name", "permission", "input", "output"),
    [
        ("chat.settings.get", "chat.manage", NoIn, SettingsOut),
        ("chat.page.closed_count", "chat.manage", NoIn, ClosedCountOut),
        ("chat.public.page", "chat.public", NoIn, PublicPageOut),
        ("chat.public.messages", "chat.public", PublicMessagesIn, PublicMessagesOut),
    ],
)
def test_declarations(name, permission, input, output):
    op = get(name)
    assert (op.kind, op.permission, op.input, op.output) == ("query", permission, input, output)


def test_no_read_of_the_chat_is_an_assistant_tool():
    for name in ("chat.settings.get", "chat.page.closed_count", "chat.public.page", "chat.public.messages"):
        assert get(name).ai is INTERNAL, name


# chat.settings.get


def test_without_settings_the_chat_is_closed_with_its_button_on():
    settings = run("chat.settings.get")
    assert settings.model_dump() == {
        "account_id": None,
        "account_address": "",
        "open": False,
        "page_url": f"https://{A.key}.{django_settings.HUB_BASE_DOMAIN}/p/{A.key}/chat",
        "website_button": True,
    }


def test_with_its_account_the_chat_is_open():
    account = make_account("citas@salonaurora.example")
    Settings.objects.create(account=account, website_button=False)
    settings = run("chat.settings.get")
    assert (settings.account_id, settings.account_address, settings.open) == (account.id, account.address, True)
    assert settings.website_button is False


def test_an_account_disconnected_from_the_inbox_closes_the_chat():
    account = make_account()
    Settings.objects.create(account=account)
    account.delete()
    assert run("chat.settings.get").open is False


def test_only_whoever_manages_the_chat_reads_its_settings():
    with pytest.raises(PermissionDenied):
        run("chat.settings.get", ctx=ctx_for("hub_manager"))


# chat.page.closed_count


def test_the_bell_counts_the_chat_closed_to_customers():
    assert run("chat.page.closed_count").count == 1
    Settings.objects.create(account=make_account())
    assert run("chat.page.closed_count").count == 0


# chat.public.page


def test_the_page_says_whose_it_is_and_whether_it_is_open():
    page = run("chat.public.page", ctx=visitor())
    assert page.model_dump() == {
        "business_name": business_name(A),
        "logo_url": "",
        "privacy_policy_url": privacy_policy_url(),
        "open": False,
        "website_button": False,
        "website_url": "",
    }


def test_the_website_shows_the_button_of_an_open_chat_that_wants_it():
    settings = Settings.objects.create(account=make_account())
    assert run("chat.public.page", ctx=visitor()).website_button is True
    settings.website_button = False
    settings.save()
    assert run("chat.public.page", ctx=visitor()).website_button is False


# chat.public.messages


def test_the_messages_of_a_key_are_the_inbox_transcript_as_the_chat_shows_it():
    chat = chat_conversation()
    inbox = chat.inbox_conversation
    asked = make_message(
        inbox, "q@salon.example", direction="inbound", origin="chat", from_name="Carmen Ruiz", text="¿Hay hueco?",
        sent_at=AT, attachments=[{"id": "a1", "name": "foto.jpg", "content_type": "image/jpeg", "size": 3, "part": "2"}],
    )
    answered = make_message(
        inbox, "r@salon.example", direction="outbound", origin="hub", status=Message.Status.SENT,
        from_name="Marta", sent_by_name="Marta", text="Sí, a las 10:30.", sent_at=AT + dt.timedelta(minutes=12),
    )
    page = run("chat.public.messages", {"key": KEY}, visitor())
    assert page.has_more is False
    assert [message.model_dump() for message in page.messages] == [
        {
            "id": asked.id,
            "author": "customer",
            "author_name": "Carmen Ruiz",
            "text": "¿Hay hueco?",
            "created_at": AT,
            "attachments": [{"id": "a1", "name": "foto.jpg", "content_type": "image/jpeg", "size": 3}],
        },
        {
            "id": answered.id,
            "author": "agent",
            "author_name": "Marta",
            "text": "Sí, a las 10:30.",
            "created_at": AT + dt.timedelta(minutes=12),
            "attachments": [],
        },
    ]


def test_the_earlier_messages_come_by_pages():
    inbox = chat_conversation().inbox_conversation
    rows = [make_message(inbox, f"m{n}@x", direction="inbound", sent_at=AT + dt.timedelta(minutes=n)) for n in range(3)]
    newest = run("chat.public.messages", {"key": KEY, "limit": 2}, visitor())
    assert ([m.id for m in newest.messages], newest.has_more) == ([rows[1].id, rows[2].id], True)
    earlier = run("chat.public.messages", {"key": KEY, "before": str(rows[1].id), "limit": 2}, visitor())
    assert ([m.id for m in earlier.messages], earlier.has_more) == ([rows[0].id], False)


def test_a_key_that_opens_nothing_is_not_found():
    chat_conversation()
    with pytest.raises(NotFound) as refused:
        run("chat.public.messages", {"key": "x" * 43}, visitor())
    assert refused.value.code == "chat.conversation_not_found"


def test_a_key_of_one_business_opens_nothing_in_another(hub_b):
    chat_conversation()
    with use_hub(hub_b), pytest.raises(NotFound):
        run("chat.public.messages", {"key": KEY}, visitor(B))
