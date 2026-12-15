"""The email to the team when nobody reads a customer's message in 5 minutes (CHAT-F15).

A scheduled task of every minute, on demand: its ``pending`` says when the first unread message of a conversation not
alerted yet turns 5 minutes old. Each run takes the conversations due, skipping those another run holds, and after the
COMMIT one email per conversation and person leaves to whoever of the business has an account, an email and the
chat's permission, in each person's language, with who wrote, what they wrote and the link to the conversation in the
Hub. Reading the conversation calls it off, and the next unread message alerts again.
"""

import datetime as dt

import pytest
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import mail
from django.utils import timezone
from live.context import system_context
from live.operations import INTERNAL, get

from apps.chat.mail import LEASE
from apps.chat.models import Attachment, Conversation
from apps.chat.schemas import ConversationRef, NoIn
from apps.chat.schemas.team_alerts import AlertClaimOut, AlertRecordIn, AlertRecordOut, RunOut
from apps.customer.models import Customer
from base import business_mail, scheduler
from base.models import Hub, Membership
from base.models.profile import Profile
from base.roles import OFF, ON
from base.schemas.scheduler import PendingOut
from base.tenancy.context import current_alias
from base.tests.roles import a_role, held_by

from .conftest import HUB_DB, A, Browser, conversation, ctx_for, named, run, team, written

pytestmark = HUB_DB

NOON = dt.datetime(2026, 12, 14, 12, 0, tzinfo=dt.UTC)
NEXT = "chat.team_alert.next_due"
CARMEN = "carmen@correo.example"
QUESTION = "¿Tenéis hueco el sábado?"


def minutes(count: float) -> dt.timedelta:
    return dt.timedelta(minutes=count)


@pytest.fixture
def clock(monkeypatch):
    """The clock stopped at noon; ``clock(at)`` moves it."""

    def move(at: dt.datetime) -> None:
        monkeypatch.setattr(timezone, "now", lambda: at)

    move(NOON)
    return move


@pytest.fixture
def deliver(django_capture_on_commit_callbacks):
    """``deliver()``: one run of the task, with its emails handed to the mail server after the COMMIT."""

    def sweep():
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            return run("chat.team_alert.run", {}, system_context(A))

    return sweep


def person(username: str, role: str = Membership.Role.EMPLOYEE, email: str | None = None, language: str = ""):
    """Somebody of business A who entered with ``role``, with ``email`` (``<username>@negocio.example`` unless given)."""
    address = f"{username}@negocio.example" if email is None else email
    user = get_user_model().objects.create_user(username=username, email=address, password="pw")
    Membership.objects.create(user=user, host=A.key, role=role)
    if language:
        Profile.objects.create(username=username, language=language)
    return user


@pytest.fixture
def staff(in_business_a):
    """The team of a Spanish business: who answers the chat, and an accountancy firm, who does not."""
    Hub.objects.filter(slug=A.key).update(language="es")
    named("Peluquería Ana")
    person("olga", Membership.Role.OWNER)
    person("marta", Membership.Role.MANAGER)
    person("eva")
    person("leo", Membership.Role.ACCOUNTANT)


def waiting(email: str = CARMEN, text: str = QUESTION, **fields) -> Conversation:
    """A conversation with a message of the customer, written now, that nobody has read."""
    chat = conversation(email, unread_since=timezone.now(), **fields)
    written(chat, text)
    return chat


def first_due() -> dt.datetime | None:
    return run(NEXT, {}, system_context(A)).at


def kept(chat: Conversation) -> Conversation:
    return Conversation.objects.get(pk=chat.pk)


def sent_to() -> list[str]:
    return sorted(email.to[0] for email in mail.outbox)


def link(chat: Conversation) -> str:
    return f"https://{A.key}.{settings.HUB_BASE_DOMAIN}/chat/conversations?conversation={chat.id}"


def test_declarations():
    assert (get(NEXT).kind, get(NEXT).input, get(NEXT).output) == ("query", NoIn, PendingOut)
    for name, op_input, op_output in [
        ("chat.team_alert.run", NoIn, RunOut),
        ("chat.team_alert.claim", ConversationRef, AlertClaimOut),
        ("chat.team_alert.record", AlertRecordIn, AlertRecordOut),
    ]:
        op = get(name)
        assert (op.kind, op.input, op.output) == ("command", op_input, op_output)
    for name in (NEXT, "chat.team_alert.run", "chat.team_alert.claim", "chat.team_alert.record"):
        op = get(name)
        assert (op.permission, op.ai_spec(), op.expose_api) == ("chat.receive", INTERNAL, False)
        assert not ctx_for("hub_owner").has(op.permission)


def test_the_task_runs_every_minute_on_demand():
    [task] = [task for task in scheduler.tasks() if task.app_label == "chat" and task.name == "team_alerts"]

    assert (task.operation, task.cron, task.pending, task.paced_by_use) == (
        "chat.team_alert.run",
        "* * * * *",
        NEXT,
        False,
    )


# ── When it is due ─────────────────────────────────────────────────────────────────────────────────────────────────


def test_with_nothing_unread_it_says_no_time(clock):
    conversation()

    assert first_due() is None


def test_an_unread_message_is_due_five_minutes_after_it_came(clock):
    waiting()
    clock(NOON - minutes(1))
    waiting("luis@correo.example")

    assert first_due() == NOON + minutes(4)


def test_a_conversation_already_alerted_is_not_due(clock):
    waiting(team_alerted_at=NOON)

    assert first_due() is None


def test_one_another_run_holds_is_due_when_its_hold_ends(clock):
    waiting(alert_claimed_until=NOON + minutes(10))

    assert first_due() == NOON + minutes(10)


# ── Who gets it, and what it says ──────────────────────────────────────────────────────────────────────────────────


def test_whoever_answers_the_chat_with_an_email_gets_one_in_the_business_s_language(clock, deliver, staff):
    card = run("customer.customer.create", {"name": "Carmen López", "email": CARMEN})
    chat = waiting(customer=Customer.objects.get(pk=card.id))
    clock(NOON + minutes(5))

    assert deliver().queued == 1

    assert sent_to() == ["eva@negocio.example", "marta@negocio.example", "olga@negocio.example"]
    email = next(email for email in mail.outbox if email.to == ["eva@negocio.example"])
    assert (email.from_email, email.reply_to, email.attachments) == (settings.DEFAULT_FROM_EMAIL, [], [])
    assert email.subject == "Carmen López espera respuesta en el chat"
    assert email.body.splitlines() == [
        "Carmen López ha escrito en el chat de Peluquería Ana y nadie lo ha leído todavía:",
        "",
        QUESTION,
        "",
        f"Abrir la conversación: {link(chat)}",
    ]
    assert kept(chat).team_alerted_at == NOON + minutes(5)
    assert kept(chat).alert_claimed_until is None


def test_each_person_in_the_language_they_chose(clock, deliver, staff):
    person("ana", Membership.Role.ADMIN, language="en")
    chat = waiting()
    clock(NOON + minutes(5))

    deliver()

    email = next(email for email in mail.outbox if email.to == ["ana@negocio.example"])
    assert email.subject == f"{CARMEN} is waiting for an answer in the chat"
    assert email.body.splitlines()[0] == f"{CARMEN} wrote in the chat of Peluquería Ana and nobody has read it yet:"
    assert email.body.splitlines()[-1] == f"Open the conversation: {link(chat)}"


def test_nobody_without_an_email_or_without_the_chat_s_permission_gets_it(clock, deliver, staff):
    person("sin_correo", email="")
    Hub.objects.filter(slug=A.key).update(
        state={"members": [{"user_id": "9", "role": "hub_employee", "email": "nuevo@negocio.example", "name": "Nuevo"}]}
    )
    waiting()
    clock(NOON + minutes(5))

    deliver()

    assert "leo@negocio.example" not in sent_to()
    assert "nuevo@negocio.example" not in sent_to()
    assert len(sent_to()) == 3


def test_whoever_does_not_see_the_customers_contact_reads_their_email_masked(clock, deliver, staff):
    held_by(person("rosa"), a_role("Counter", chat__reply=ON, base__view_customer_contact=OFF))
    waiting()
    clock(NOON + minutes(5))

    deliver()

    email = next(email for email in mail.outbox if email.to == ["rosa@negocio.example"])
    assert email.subject == "c•••@correo.example espera respuesta en el chat"
    assert CARMEN not in email.body


def test_it_says_the_first_unread_message_and_the_files_of_one_without_text(clock, deliver, staff):
    chat = waiting(text="")
    for name in ("pelo.jpg", "idea.jpg"):
        Attachment.objects.create(
            message=chat.messages.get(), name=name, content_type="image/jpeg", size=10, file_key=f"chat/{name}"
        )
    clock(NOON + minutes(1))
    written(chat, "¿Me decís algo?")
    clock(NOON + minutes(5))

    deliver()

    assert mail.outbox[0].body.splitlines()[2] == "pelo.jpg, idea.jpg"


def test_one_email_per_conversation_and_person(clock, deliver, staff):
    waiting()
    waiting("luis@correo.example")
    clock(NOON + minutes(5))

    assert deliver().queued == 2
    assert len(mail.outbox) == 6


# ── Once, until somebody reads ─────────────────────────────────────────────────────────────────────────────────────


def test_not_before_five_minutes(clock, deliver, staff):
    chat = waiting()
    clock(NOON + minutes(4.9))

    assert deliver().queued == 0
    assert (mail.outbox, kept(chat).team_alerted_at) == ([], None)


def test_read_before_five_minutes_nothing_leaves(clock, deliver, staff):
    chat = waiting()
    clock(NOON + minutes(2))
    run("chat.conversation.read", {"conversation_id": str(chat.id)}, team())
    clock(NOON + minutes(5))

    assert first_due() is None
    deliver()
    assert mail.outbox == []


def test_alerted_once_until_somebody_reads_and_another_message_comes(clock, deliver, staff):
    browser = Browser(language="es")
    key = browser.send(email=CARMEN).key
    chat = Conversation.objects.get()
    clock(NOON + minutes(5))
    deliver()
    clock(NOON + minutes(6))
    browser.send("¿Hola?", key=key)
    clock(NOON + minutes(11))

    assert (first_due(), deliver().queued) == (None, 0)
    run("chat.conversation.read", {"conversation_id": str(chat.id)}, team())
    clock(NOON + minutes(12))
    browser.send("¿Seguís ahí?", key=key)

    assert first_due() == NOON + minutes(17)
    clock(NOON + minutes(17))
    deliver()
    assert len(mail.outbox) == 6


def test_nobody_to_tell_leaves_it_alerted(clock, deliver, in_business_a):
    chat = waiting()
    clock(NOON + minutes(5))

    deliver()

    assert (mail.outbox, kept(chat).team_alerted_at) == ([], NOON + minutes(5))
    assert first_due() is None


# ── Taken once, sent again when the mail server fails ──────────────────────────────────────────────────────────────


def test_what_another_run_took_is_not_taken_again_until_its_hold_ends(clock, staff):
    chat = waiting()
    clock(NOON + minutes(5))
    system = system_context(A)
    claim = get("chat.team_alert.claim")

    taken = claim(system, ConversationRef(conversation_id=chat.id))
    again = claim(system, ConversationRef(conversation_id=chat.id))

    assert (taken.claimed, len(taken.letters), again.claimed) == (True, 3, False)
    assert run("chat.team_alert.run", {}, system).queued == 0
    clock(NOON + minutes(5) + LEASE + minutes(1))
    assert claim(system, ConversationRef(conversation_id=chat.id)).claimed is True


def test_read_while_its_email_left_the_next_message_alerts_again(clock, staff):
    chat = waiting()
    clock(NOON + minutes(5))
    system = system_context(A)
    taken = get("chat.team_alert.claim")(system, ConversationRef(conversation_id=chat.id))
    run("chat.conversation.read", {"conversation_id": str(chat.id)}, team())

    get("chat.team_alert.record")(system, AlertRecordIn(conversation_id=chat.id, unread_since=taken.unread_since))

    assert (kept(chat).team_alerted_at, kept(chat).alert_claimed_until) == (None, None)


def test_a_mail_server_that_fails_sends_again_the_next_minute_only_the_letters_that_did_not_leave(
    clock, deliver, staff, monkeypatch
):
    chat = waiting()
    clock(NOON + minutes(5))
    send = business_mail.send
    letters = []

    def down_after_the_first(letter):
        letters.append(letter)
        if len(letters) > 1:
            raise business_mail.NotSent(business_mail.UNAVAILABLE)
        send(letter)

    monkeypatch.setattr(business_mail, "send", down_after_the_first)
    deliver()

    assert (len(mail.outbox), kept(chat).team_alerted_at, kept(chat).alert_claimed_until) == (1, None, None)
    assert first_due() == NOON + minutes(5)
    monkeypatch.setattr(business_mail, "send", lambda letter: letters.append(letter) or send(letter))
    clock(NOON + minutes(6))
    deliver()

    assert kept(chat).team_alerted_at == NOON + minutes(6)
    # Whoever got it is not sent it again; the others get the same letters as on the first try.
    assert len(mail.outbox) == 3
    assert {letter.to: letter.key for letter in letters[3:]} == {letter.to: letter.key for letter in letters[1:3]}
    assert kept(chat).team_alert_keys == []


def test_an_address_that_refuses_the_email_does_not_hold_the_others(clock, deliver, staff, monkeypatch):
    chat = waiting()
    clock(NOON + minutes(5))
    send = business_mail.send

    def refuses_eva(letter):
        if letter.to == "eva@negocio.example":
            raise business_mail.NotSent(business_mail.REFUSED)
        send(letter)

    monkeypatch.setattr(business_mail, "send", refuses_eva)
    deliver()

    assert sent_to() == ["marta@negocio.example", "olga@negocio.example"]
    assert kept(chat).team_alerted_at == NOON + minutes(5)


def test_a_demo_tells_nobody(clock, deliver, staff):
    Hub.objects.filter(slug=A.key).update(is_demo=True)
    waiting()
    clock(NOON + minutes(5))

    assert first_due() is None
    assert deliver().queued == 0
    assert mail.outbox == []


def test_reading_forgets_who_was_told_of_the_unread_message(clock, staff):
    chat = waiting(team_alert_keys=["36337d3a-9f6c-40b4-b115-619cee7ed4f8"])

    run("chat.conversation.read", {"conversation_id": str(chat.id)}, team())

    assert kept(chat).team_alert_keys == []
