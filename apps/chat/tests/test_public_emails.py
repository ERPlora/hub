"""Stopping the emails of a conversation and asking for them again (CHAT-F18).

The chat page, with the conversation's key and no reCAPTCHA (it sends nothing to anybody), keeps whether the customer
wants the emails of the team's answers. Stopped, no answer of that conversation is emailed any more, not even one
waiting to be tried again; asked for again, the next answer is, not those written meanwhile. The page and the team's
conversation say which it is.
"""

import datetime as dt
import uuid

import pytest
from django.core import mail
from django.utils import timezone
from live.context import system_context
from live.errors import NotFound
from live.operations import INTERNAL, get

from apps.chat import events
from apps.chat.keys import key_for
from apps.chat.models import Conversation, Message
from apps.chat.schemas.messages import MessagesOut
from apps.chat.schemas.public import PublicEmailsIn, PublicEmailsOut, PublicMessagesOut
from base.public_recaptcha import RecaptchaIn
from base.tenancy.context import current_alias

from .conftest import HUB_DB, A, Browser, conversation, run, team, written
from .conftest import events as recorded

pytestmark = HUB_DB

NOON = dt.datetime(2026, 12, 14, 12, 0, tzinfo=dt.UTC)
CARMEN = "carmen@correo.example"


@pytest.fixture
def clock(monkeypatch):
    monkeypatch.setattr(timezone, "now", lambda: NOON)


@pytest.fixture
def after_commit(django_capture_on_commit_callbacks):
    def committed(call):
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            return call()

    return committed


def asked(email: str = CARMEN) -> Conversation:
    chat = conversation(email)
    written(chat, "¿Tenéis hueco el sábado?")
    return chat


def emails(chat: Conversation, wanted: bool, browser: Browser | None = None):
    return (browser or Browser()).call("chat.public.set_emails", {"key": key_for(chat.id), "emails": wanted})


def answer(chat: Conversation, text: str = "Sí, a las 10."):
    return run("chat.message.send", {"conversation_id": str(chat.id), "text": text, "client_key": str(uuid.uuid4())}, team())


def team_sees(chat: Conversation) -> tuple[bool, bool]:
    """Whether the team's conversation, and its row of the list, say the customer gets the emails."""
    one = run("chat.conversation.get", {"conversation_id": str(chat.id)}, team())
    [row] = [row for row in run("chat.conversation.list", {}, team()).rows if row.id == chat.id]
    return one.emails, row.emails


def page_says(chat: Conversation) -> bool:
    return Browser().call("chat.public.messages", {"key": key_for(chat.id)}).emails


def test_declaration():
    op = get("chat.public.set_emails")
    assert (op.kind, op.permission, op.input, op.output) == ("command", "chat.public", PublicEmailsIn, PublicEmailsOut)
    assert op.ai_spec() == INTERNAL
    # It sends nothing to anybody: no reCAPTCHA.
    assert not issubclass(op.input, RecaptchaIn)
    assert get("chat.public.messages").output is PublicMessagesOut
    assert issubclass(PublicMessagesOut, MessagesOut)


def test_a_new_conversation_gets_the_emails(clock):
    chat = asked()
    assert (page_says(chat), team_sees(chat)) == (True, (True, True))


def test_stopped_the_page_and_the_team_say_so_and_no_answer_is_emailed(clock, after_commit):
    chat = asked()

    assert emails(chat, False).emails is False

    assert Conversation.objects.get(pk=chat.pk).unsubscribed_at == NOON
    assert (page_says(chat), team_sees(chat)) == (False, (False, False))
    assert recorded(events.EMAILS_CHANGED) == [{"id": str(chat.id), "emails": False}]
    after_commit(lambda: answer(chat))
    assert mail.outbox == []


def test_asked_for_again_the_next_answer_is_emailed_not_those_written_meanwhile(clock, after_commit):
    chat = asked()
    emails(chat, False)
    meanwhile = after_commit(lambda: answer(chat, "Mañana te digo."))

    assert emails(chat, True).emails is True

    assert (Conversation.objects.get(pk=chat.pk).unsubscribed_at, page_says(chat)) == (None, True)
    assert recorded(events.EMAILS_CHANGED)[-1] == {"id": str(chat.id), "emails": True}
    assert Message.objects.get(pk=meanwhile.id).email_status == ""
    after_commit(lambda: answer(chat, "Sí, a las 10."))
    assert [email.body.splitlines()[2] for email in mail.outbox] == ["Sí, a las 10."]


def test_the_same_choice_again_changes_nothing_and_tells_nobody(clock):
    chat = asked()
    emails(chat, True)
    emails(chat, False)
    emails(chat, False)
    assert [event["emails"] for event in recorded(events.EMAILS_CHANGED)] == [False]


def test_stopped_an_email_waiting_for_its_next_try_or_being_sent_does_not_leave(clock):
    chat = asked()
    waiting, on_its_way = answer(chat), answer(chat, "¿Te va bien?")
    Message.objects.filter(pk=on_its_way.id).update(email_status=Message.EmailStatus.SENDING, email_tries=1)

    emails(chat, False)

    for sent in (waiting, on_its_way):
        assert Message.objects.filter(pk=sent.id).values_list("email_status", "email_due_at").get() == ("", None)
    assert run("chat.reply_email.next_due", {}, system_context(A)).at is None


def test_only_the_conversation_of_the_key_changes(clock):
    chat, other = asked(), asked()
    emails(chat, False)
    assert Conversation.objects.get(pk=other.pk).unsubscribed_at is None


def test_a_key_that_opens_nothing_changes_nothing_and_says_so_in_the_visitor_s_language(clock):
    with pytest.raises(NotFound) as refused:
        Browser(language="es").call("chat.public.set_emails", {"key": key_for(uuid.uuid7()), "emails": False})
    assert refused.value.code == "chat.conversation_not_found"
    assert str(refused.value) == "Este enlace ya no abre ninguna conversación. Puedes empezar otra."
    assert recorded(events.EMAILS_CHANGED) == []
