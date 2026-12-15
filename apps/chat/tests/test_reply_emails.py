"""The email to the customer with the answers they have not seen (CHAT-F10).

A scheduled task of every minute, on demand: its ``pending`` says when the oldest answer of the team the chat page has
not shown, and no email has carried, turns 3 minutes old. Each run takes the conversations due, skipping those another
run holds, and after the COMMIT one email per conversation leaves with every such answer, from the platform's mailbox,
with no ``Reply-To`` and no file, in the conversation's language and with the link back to it.
"""

import datetime as dt

import pytest
from django.conf import settings
from django.core import mail
from django.utils import timezone
from live.context import system_context
from live.operations import INTERNAL, get

from apps.chat.keys import key_for
from apps.chat.models import Attachment, Conversation, Message
from apps.chat.schemas import ConversationRef, NoIn
from apps.chat.schemas.reply_emails import ReplyClaimOut, ReplyRecordIn, ReplyRecordOut, RunOut
from apps.chat.queries import reply_emails
from base import business_mail, scheduler
from base.models import Hub
from base.models.scheduler import TaskSchedule
from base.schemas.scheduler import PendingOut
from base.tenancy.context import current_alias

from .conftest import HUB_DB, A, Browser, conversation, ctx_for, named, run, written

pytestmark = HUB_DB

NOON = dt.datetime(2026, 12, 14, 12, 0, tzinfo=dt.UTC)
NEXT = "chat.reply_email.next_due"
TEAM = Message.Author.TEAM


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
            return run("chat.reply_email.run", {}, system_context(A))

    return sweep


def first_due() -> dt.datetime | None:
    return run(NEXT, {}, system_context(A)).at


def answered(chat: Conversation, text: str, name: str = "Laura") -> Message:
    return written(chat, text, author=TEAM, name=name)


def kept(chat: Conversation) -> Conversation:
    return Conversation.objects.get(pk=chat.pk)


def test_declarations():
    assert (get(NEXT).kind, get(NEXT).input, get(NEXT).output) == ("query", NoIn, PendingOut)
    for name, op_input, op_output in [
        ("chat.reply_email.run", NoIn, RunOut),
        ("chat.reply_email.claim", ConversationRef, ReplyClaimOut),
        ("chat.reply_email.record", ReplyRecordIn, ReplyRecordOut),
    ]:
        op = get(name)
        assert (op.kind, op.input, op.output) == ("command", op_input, op_output)
    for name in (NEXT, "chat.reply_email.run", "chat.reply_email.claim", "chat.reply_email.record"):
        op = get(name)
        assert (op.permission, op.ai_spec(), op.expose_api) == ("chat.receive", INTERNAL, False)
        assert not ctx_for("hub_owner").has(op.permission)


def test_the_task_runs_every_minute_on_demand():
    [task] = [task for task in scheduler.tasks() if task.app_label == "chat" and task.name == "reply_emails"]

    assert (task.operation, task.cron, task.pending, task.paced_by_use) == (
        "chat.reply_email.run",
        "* * * * *",
        NEXT,
        False,
    )


# ── When it is due ─────────────────────────────────────────────────────────────────────────────────────────────────


def test_with_no_answer_it_says_no_time(clock):
    written(conversation(), "¿Tenéis hueco el sábado?")

    assert first_due() is None


def test_an_answer_is_due_three_minutes_after_it_was_written(clock):
    chat = conversation()
    answered(chat, "Sí, a las 11.")
    clock(NOON + minutes(1))
    answered(chat, "¿Te lo reservo?")

    assert first_due() == NOON + minutes(3)


def test_an_answer_the_page_showed_is_not_due(clock):
    chat = conversation()
    answered(chat, "Sí, a las 11.")
    Conversation.objects.filter(pk=chat.pk).update(customer_seen_at=NOON)

    assert first_due() is None


def test_after_what_the_page_showed_the_next_answer_is_due(clock):
    chat = conversation()
    answered(chat, "Sí, a las 11.")
    clock(NOON + minutes(2))
    answered(chat, "¿Te lo reservo?")
    Conversation.objects.filter(pk=chat.pk).update(customer_seen_at=NOON + minutes(1))

    assert first_due() == NOON + minutes(5)


def test_an_answer_an_email_already_carried_is_not_due(clock):
    chat = conversation()
    answered(chat, "Sí, a las 11.")
    Conversation.objects.filter(pk=chat.pk).update(customer_emailed_until=NOON)

    assert first_due() is None


def test_one_another_run_holds_is_due_when_its_hold_ends(clock):
    answered(conversation(email_claimed_until=NOON + minutes(10)), "Sí, a las 11.")

    assert first_due() == NOON + minutes(10)


def test_the_soonest_conversation_rules(clock):
    answered(conversation("luis@correo.example"), "Mañana abrimos a las 9.")
    clock(NOON - minutes(2))
    answered(conversation(), "Sí, a las 11.")

    assert first_due() == NOON + minutes(1)


# ── The email ──────────────────────────────────────────────────────────────────────────────────────────────────────


def test_every_answer_not_seen_goes_in_one_email_in_the_conversation_s_language(clock, deliver):
    named("Peluquería Ana")
    chat = conversation(language="es")
    answered(chat, "Sí, tenemos hueco a las 11.")
    clock(NOON + minutes(1))
    last = answered(chat, "¿Te lo reservo?", name="Marta")
    clock(NOON + minutes(3))

    assert deliver().queued == 1

    [email] = mail.outbox
    assert (email.to, email.from_email) == (["carmen@correo.example"], settings.DEFAULT_FROM_EMAIL)
    assert (email.reply_to, email.attachments) == ([], [])
    assert email.subject == "Peluquería Ana te ha contestado en el chat"
    link = f"https://{A.key}.{settings.HUB_BASE_DOMAIN}/p/{A.key}/chat#{key_for(chat.id)}"
    assert email.body.splitlines() == [
        "Peluquería Ana te ha contestado en el chat:",
        "",
        "Laura:",
        "Sí, tenemos hueco a las 11.",
        "",
        "Marta:",
        "¿Te lo reservo?",
        "",
        f"Seguir en el chat: {link}",
        "",
        "Para contestar, escribe en el chat: las respuestas a este correo no le llegan a nadie.",
    ]
    assert kept(chat).customer_emailed_until == last.created_at
    assert kept(chat).email_claimed_until is None


def test_in_english_for_a_conversation_started_in_english(clock, deliver):
    named("Ana's Salon")
    chat = conversation(language="en")
    answered(chat, "Yes, at 11.")
    clock(NOON + minutes(3))

    deliver()

    [email] = mail.outbox
    assert email.subject == "Ana's Salon has answered you in the chat"
    assert email.body.splitlines()[0] == "Ana's Salon has answered you in the chat:"
    assert "To answer, write in the chat: replies to this email reach nobody." in email.body
    assert f"Continue in the chat: https://{A.key}." in email.body


def test_an_answer_with_files_names_them_and_one_without_signature_is_the_business_s(clock, deliver):
    named("Peluquería Ana")
    chat = conversation()
    photo = answered(chat, "", name="")
    for name in ("carta.pdf", "salon.jpg"):
        Attachment.objects.create(message=photo, name=name, content_type="image/jpeg", size=10, file_key=f"chat/{name}")
    clock(NOON + minutes(3))

    deliver()

    [email] = mail.outbox
    assert "\nPeluquería Ana:\nArchivos: carta.pdf, salon.jpg\n" in email.body
    assert email.attachments == []


def test_an_answer_younger_than_three_minutes_waits(clock, deliver):
    chat = conversation()
    answered(chat, "Sí, a las 11.")
    clock(NOON + minutes(2.9))

    assert deliver().queued == 0
    assert (mail.outbox, kept(chat).customer_emailed_until) == ([], None)


def test_no_email_once_the_page_showed_the_answers(clock, deliver):
    browser = Browser()
    chat = Conversation.objects.get(pk=browser.send(email="carmen@correo.example").conversation_id)
    answered(chat, "Sí, a las 11.")
    clock(NOON + minutes(3))
    browser.call("chat.public.read", {"conversation_id": str(chat.id), "until": NOON.isoformat()})

    deliver()

    assert mail.outbox == []


def test_an_answer_already_emailed_never_goes_again_and_the_next_one_goes_alone(clock, deliver):
    chat = conversation()
    answered(chat, "Sí, a las 11.")
    clock(NOON + minutes(3))
    deliver()
    clock(NOON + minutes(4))

    assert deliver().queued == 0
    answered(chat, "Te esperamos.")
    clock(NOON + minutes(7))
    deliver()

    assert len(mail.outbox) == 2
    assert "Te esperamos." in mail.outbox[1].body
    assert "Sí, a las 11." not in mail.outbox[1].body


def test_one_email_per_conversation(clock, deliver):
    answered(conversation(), "Sí, a las 11.")
    answered(conversation("luis@correo.example"), "Mañana abrimos a las 9.")
    clock(NOON + minutes(3))

    assert deliver().queued == 2
    assert sorted(email.to[0] for email in mail.outbox) == ["carmen@correo.example", "luis@correo.example"]


def test_a_closed_conversation_still_gets_its_answers(clock, deliver):
    answered(conversation(status=Conversation.Status.CLOSED), "Lo dejamos resuelto.")
    clock(NOON + minutes(3))

    deliver()

    assert len(mail.outbox) == 1


# ── Taken once, sent again when the mail server fails ──────────────────────────────────────────────────────────────


def test_what_another_run_took_is_not_taken_again_until_its_hold_ends(clock):
    chat = conversation()
    answered(chat, "Sí, a las 11.")
    clock(NOON + minutes(3))
    system = system_context(A)
    claim = get("chat.reply_email.claim")

    taken = claim(system, ConversationRef(conversation_id=chat.id))
    again = claim(system, ConversationRef(conversation_id=chat.id))

    assert (taken.claimed, again.claimed) == (True, False)
    assert run("chat.reply_email.run", {}, system).queued == 0
    clock(NOON + minutes(3) + reply_emails.LEASE + minutes(1))
    assert claim(system, ConversationRef(conversation_id=chat.id)).claimed is True


def test_two_runs_send_one_email(clock, deliver):
    answered(conversation(), "Sí, a las 11.")
    clock(NOON + minutes(3))

    deliver()
    deliver()

    assert len(mail.outbox) == 1


def test_an_answer_written_while_the_email_leaves_goes_in_the_next_one(clock):
    chat = conversation()
    answered(chat, "Sí, a las 11.")
    clock(NOON + minutes(3))
    system = system_context(A)
    taken = get("chat.reply_email.claim")(system, ConversationRef(conversation_id=chat.id))
    answered(chat, "Te esperamos.")

    get("chat.reply_email.record")(system, ReplyRecordIn(conversation_id=chat.id, until=taken.until))

    assert first_due() == NOON + minutes(6)


def test_a_mail_server_that_fails_loses_nothing_the_next_run_sends_it(clock, deliver, monkeypatch):
    chat = conversation()
    answered(chat, "Sí, a las 11.")
    clock(NOON + minutes(3))
    send = business_mail.send

    def down(letter):
        raise business_mail.NotSent(business_mail.UNAVAILABLE)

    monkeypatch.setattr(business_mail, "send", down)
    deliver()

    assert (mail.outbox, kept(chat).customer_emailed_until, kept(chat).email_claimed_until) == ([], None, None)
    assert first_due() == NOON + minutes(3)
    monkeypatch.setattr(business_mail, "send", send)
    clock(NOON + minutes(4))
    deliver()

    assert len(mail.outbox) == 1


def test_an_address_that_refuses_the_email_is_not_tried_again(clock, deliver, monkeypatch):
    chat = conversation()
    last = answered(chat, "Sí, a las 11.")
    clock(NOON + minutes(3))

    def refused(letter):
        raise business_mail.NotSent(business_mail.REFUSED)

    monkeypatch.setattr(business_mail, "send", refused)
    deliver()

    assert kept(chat).customer_emailed_until == last.created_at
    assert first_due() is None


def test_sent_again_it_is_the_same_letter_so_a_mailbox_shows_it_once(clock, deliver, monkeypatch):
    chat = conversation()
    answered(chat, "Sí, a las 11.")
    clock(NOON + minutes(3))
    letters = []

    def down(letter):
        letters.append(letter)
        raise business_mail.NotSent(business_mail.UNAVAILABLE)

    monkeypatch.setattr(business_mail, "send", down)
    deliver()
    deliver()

    assert len(letters) == 2
    assert letters[0].key == letters[1].key


def test_a_demo_sends_no_email(clock, deliver):
    # Anybody takes a demo: its answers would leave from the platform's mailbox to any address typed on its page.
    Hub.objects.filter(slug=A.key).update(is_demo=True)
    answered(conversation(), "Sí, a las 11.")
    clock(NOON + minutes(3))

    assert first_due() is None
    assert deliver().queued == 0
    assert mail.outbox == []


def test_the_worker_comes_when_an_answer_turns_three_minutes_old(clock, monkeypatch):
    # Inside the test's transaction a released connection could not be opened again.
    monkeypatch.setattr(scheduler, "close_old_connections", lambda: None)
    scheduler.sync(NOON)
    answered(conversation(), "Sí, a las 11.")

    scheduler.refresh(NOON, scope=A, active=frozenset({"chat"}))

    assert TaskSchedule.objects.get(app_label="chat", name="reply_emails").next_run == NOON + minutes(3)
