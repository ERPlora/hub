"""The email of an answer carries what the team wrote only to an email its customer confirmed (CHAT-F10, CHAT-F11).

Anybody may write any email on the chat page, so an answer leaves ERPlora's address for an email nobody confirmed. Until
a page opened with the link of that email's emails confirms it (``chat.public.confirm``), the email of an answer says
only that the business answered, with the link to read it in the chat; from then on it carries the answer, as before.
The browser's provisional key, and writing with the email without the link, confirm nothing.
"""

import uuid

import pytest
from django.conf import settings
from django.core import mail
from live.context import OperationContext, Scope
from live.errors import NotFound

from apps.chat.models import Conversation
from apps.chat.queries.reply_emails import SUBJECT

from base.sensitive import VIEW_CUSTOMER_CONTACT
from base.tenancy.context import use_hub

from .conftest import HUB_DB, B, Browser, key_of, run
from .test_reply_emails import CARMEN, answer, asked, laura, link, salon

pytestmark = HUB_DB

#: The fixtures these tests take from the tests of the answers' emails.
__all__ = ["laura", "salon"]

OTHER_DEVICE = "198.51.100.9"
WRITTEN = "Sí, el sábado a las 10."


def team_of(scope: Scope) -> OperationContext:
    """Somebody of the team of the business ``scope`` who answers its chat."""
    permissions = frozenset({"chat.reply", VIEW_CUSTOMER_CONTACT})
    return OperationContext(scope=scope, actor="tester", permissions=permissions, language="en")


def bodies() -> list[list[str]]:
    return [email.body.splitlines() for email in mail.outbox]


def test_until_the_customer_opens_the_link_the_email_only_says_the_business_answered(clock, after_commit, salon, laura):
    chat = asked(confirmed=False)

    after_commit(lambda: answer(chat, WRITTEN, actor=laura))

    [email] = mail.outbox
    assert (email.to, email.from_email, email.reply_to, email.attachments) == ([CARMEN], settings.DEFAULT_FROM_EMAIL, [], [])
    assert email.subject == "Peluquería Ana te ha contestado en el chat"
    assert email.body.splitlines() == [
        "Peluquería Ana te ha contestado en el chat. Lee la respuesta y sigue la conversación aquí:",
        link(chat),
        "",
        "Si no has escrito en el chat de Peluquería Ana, no tienes que hacer nada.",
        f"Dejar de recibir estos correos: {link(chat)}?emails=off",
    ]


def test_in_english_it_says_the_same(clock, after_commit, salon, laura):
    chat = asked(language="en", confirmed=False)

    after_commit(lambda: answer(chat, "Yes, Saturday at 10.", actor=laura))

    [email] = mail.outbox
    assert email.subject == str(SUBJECT) % {"business": "Peluquería Ana"} == "Peluquería Ana answered you in the chat"
    assert email.body.splitlines() == [
        "Peluquería Ana answered you in the chat. Read the answer and continue the conversation here:",
        link(chat),
        "",
        "If you did not write in Peluquería Ana's chat, there is nothing you need to do.",
        f"Stop receiving these emails: {link(chat)}?emails=off",
    ]


def test_opening_the_link_from_the_email_lets_the_next_answers_carry_what_the_team_wrote(clock, after_commit, salon):
    Browser().send("¿Tenéis hueco el sábado?", email=CARMEN)
    chat = Conversation.objects.get()
    after_commit(lambda: answer(chat, "Te digo ahora."))

    Browser(address=OTHER_DEVICE).call("chat.public.confirm", {"key": key_of(chat)})
    after_commit(lambda: answer(chat, WRITTEN))

    first, second = bodies()
    assert "Te digo ahora." not in first
    assert second[2] == WRITTEN


def test_confirming_again_keeps_it_confirmed(clock, after_commit, salon):
    chat = asked(confirmed=False)
    for _ in range(2):
        Browser().call("chat.public.confirm", {"key": key_of(chat)})

    after_commit(lambda: answer(chat, WRITTEN))

    assert bodies()[0][2] == WRITTEN


def test_the_provisional_key_of_the_browser_that_started_it_confirms_nothing(clock, after_commit, salon):
    provisional = Browser().send("¿Tenéis hueco el sábado?", email=CARMEN).key
    Browser().call("chat.public.confirm", {"key": provisional})

    after_commit(lambda: answer(Conversation.objects.get(), WRITTEN))

    assert WRITTEN not in bodies()[0]


def test_writing_with_the_email_without_the_link_confirms_nothing(clock, after_commit, salon):
    Browser().send("¿Tenéis hueco el sábado?", email=CARMEN)
    after_commit(lambda: Browser(address=OTHER_DEVICE).send("Soy Carmen otra vez.", email=CARMEN))
    chat = Conversation.objects.get()
    mail.outbox.clear()

    after_commit(lambda: answer(chat, WRITTEN))

    assert (chat.provisional_hash, len(mail.outbox)) == ("", 1)
    assert WRITTEN not in bodies()[0]


def test_the_link_that_went_to_whoever_wrote_without_it_confirms_the_email_once_opened(clock, after_commit, salon):
    Browser().send("¿Tenéis hueco el sábado?", email=CARMEN)
    after_commit(lambda: Browser(address=OTHER_DEVICE).send("Soy Carmen otra vez.", email=CARMEN))
    chat = Conversation.objects.get()

    Browser(address=OTHER_DEVICE).call("chat.public.confirm", {"key": key_of(chat)})
    after_commit(lambda: answer(chat, WRITTEN))

    assert bodies()[-1][2] == WRITTEN


def test_an_email_confirmed_with_one_business_is_not_confirmed_with_another(clock, after_commit, salon, hub_b):
    with_a = asked(confirmed=False)
    Browser().call("chat.public.confirm", {"key": key_of(with_a)})

    with use_hub(hub_b):
        Browser(scope=B).send("¿Tenéis mesa esta noche?", email=CARMEN)
        with pytest.raises(NotFound):
            Browser(scope=B).call("chat.public.confirm", {"key": key_of(with_a)})
        with_b = Conversation.objects.get()
        payload = {"conversation_id": str(with_b.id), "text": WRITTEN, "client_key": str(uuid.uuid4())}
        after_commit(lambda: run("chat.message.send", payload, team_of(B)))

    [email] = mail.outbox
    assert email.to == [CARMEN]
    assert WRITTEN not in email.body
