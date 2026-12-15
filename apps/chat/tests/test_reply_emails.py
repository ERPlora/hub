"""The customer gets each answer of the team by email (CHAT-F10).

Each answer leaves its own email after the COMMIT of ``chat.message.send``, from ERPlora's address, in the language of
the conversation, with the link that opens the conversation and the one that asks to stop these emails. One the mail
server could not take is sent again by a scheduled task of every minute, on demand, as the same email, a little later
each time, until it leaves or it has been tried ``TRIES`` times; an address that takes no mail is not tried again. A
conversation whose customer stopped its emails, and a demo, send none.
"""

import datetime as dt
import uuid

import pytest
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import mail
from django.utils import timezone
from live.context import system_context
from live.operations import INTERNAL, get

from apps.chat.keys import key_for
from apps.chat.mail import LEASE
from apps.chat.models import Conversation, Message
from apps.chat.queries import reply_emails
from apps.chat.schemas import NoIn
from apps.chat.schemas.reply_emails import MessageRef, ReplyClaimOut, ReplyRecordIn, ReplyRecordOut, ReplyRunOut
from base import business_mail, scheduler
from base.models import Hub
from base.schemas.scheduler import PendingOut
from base.tenancy.context import current_alias

from .conftest import HUB_DB, A, conversation, ctx_for, named, run, team, written

pytestmark = HUB_DB

NOON = dt.datetime(2026, 12, 14, 12, 0, tzinfo=dt.UTC)
NEXT = "chat.reply_email.next_due"
CARMEN = "carmen@correo.example"
BASE = f"https://{A.key}.{settings.HUB_BASE_DOMAIN}/p/{A.key}/chat"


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
def after_commit(django_capture_on_commit_callbacks):
    """``after_commit(call)``: runs ``call`` and then what it left for after its COMMIT, as the worker does."""

    def committed(call):
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            return call()

    return committed


@pytest.fixture
def laura():
    return get_user_model().objects.create_user(username="laura", first_name="Laura")


@pytest.fixture
def salon(in_business_a):
    named("Peluquería Ana")


def answer(chat: Conversation, text: str = "Sí, el sábado a las 10.", actor="tester", **fields):
    payload = {"conversation_id": str(chat.id), "text": text, "client_key": str(uuid.uuid4()), **fields}
    return run("chat.message.send", payload, team(actor=actor))


def asked(email: str = CARMEN, language: str = "es") -> Conversation:
    chat = conversation(email, language=language)
    written(chat, "¿Tenéis hueco el sábado?")
    return chat


def first_due() -> dt.datetime | None:
    return run(NEXT, {}, system_context(A)).at


def sweep(after_commit):
    return after_commit(lambda: run("chat.reply_email.run", {}, system_context(A)))


def kept(message) -> Message:
    return Message.objects.get(pk=message.id)


def link(chat: Conversation) -> str:
    return f"{BASE}#{key_for(chat.id)}"


def mail_server(monkeypatch, *codes: str) -> list:
    """The mail server refuses the next letters with ``codes`` (one each), then takes them; what it was handed."""
    handed, send, left = [], business_mail.send, list(codes)

    def server(letter):
        handed.append(letter)
        if left:
            raise business_mail.NotSent(left.pop(0))
        send(letter)

    monkeypatch.setattr(business_mail, "send", server)
    return handed


# ── The operations and the task ───────────────────────────────────────────────────────────────────────────────────


def test_declarations():
    assert (get(NEXT).kind, get(NEXT).input, get(NEXT).output) == ("query", NoIn, PendingOut)
    for name, op_input, op_output in [
        ("chat.reply_email.run", NoIn, ReplyRunOut),
        ("chat.reply_email.claim", MessageRef, ReplyClaimOut),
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


# ── What the customer gets ─────────────────────────────────────────────────────────────────────────────────────────


def test_each_answer_reaches_the_customer_at_once_in_the_conversation_s_language(clock, after_commit, salon, laura):
    chat = asked()

    sent = after_commit(lambda: answer(chat, actor=laura))

    [email] = mail.outbox
    assert (email.to, email.from_email, email.reply_to, email.attachments) == (
        [CARMEN],
        settings.DEFAULT_FROM_EMAIL,
        [],
        [],
    )
    assert email.subject == "Peluquería Ana te ha contestado en el chat"
    assert email.body.splitlines() == [
        "Laura, de Peluquería Ana, te ha contestado en el chat el 14 de diciembre de 2026 a las 13:00:",
        "",
        "Sí, el sábado a las 10.",
        "",
        f"Seguir en el chat: {link(chat)}",
        "",
        "Para contestar, escribe en el chat: las respuestas a este correo no llegan a nadie.",
        f"Dejar de recibir estos correos: {link(chat)}&emails=off",
    ]
    assert email.extra_headers["Message-ID"].startswith(f"<{sent.id}@")
    assert "List-Unsubscribe" not in email.extra_headers
    assert (kept(sent).email_status, kept(sent).email_due_at, kept(sent).email_tries) == ("sent", None, 1)
    assert first_due() is None


def test_an_english_conversation_gets_it_in_english(clock, after_commit, salon, laura):
    chat = asked(language="en")

    after_commit(lambda: answer(chat, "Yes, Saturday at 10.", actor=laura))

    [email] = mail.outbox
    assert email.subject == "Peluquería Ana answered you in the chat"
    lines = email.body.splitlines()
    assert lines[0] == "Laura, of Peluquería Ana, answered you in the chat on Dec. 14, 2026, 1 p.m.:"
    assert lines[4:] == [
        f"Continue in the chat: {link(chat)}",
        "",
        "To answer, write in the chat: replies to this email reach nobody.",
        f"Stop receiving these emails: {link(chat)}&emails=off",
    ]


def test_every_answer_has_its_own_email(clock, after_commit, salon, laura):
    chat = asked()

    first = after_commit(lambda: answer(chat, "Sí."))
    second = after_commit(lambda: answer(chat, "A las 10."))

    assert [email.body.splitlines()[2] for email in mail.outbox] == ["Sí.", "A las 10."]
    assert [email.extra_headers["Message-ID"].split("@")[0] for email in mail.outbox] == [
        f"<{first.id}",
        f"<{second.id}",
    ]


@pytest.mark.usefixtures("hub_files")
def test_an_answer_with_files_only_says_they_open_in_the_chat(clock, after_commit, salon, laura):
    chat = asked()
    photo = {"name": "hueco.jpg", "content_type": "image/jpeg", "data": "/9g="}

    after_commit(lambda: answer(chat, "", actor=laura, attachments=[photo, {**photo, "name": "precios.jpg"}]))

    [email] = mail.outbox
    assert email.attachments == []
    assert email.body.splitlines()[:3] == [
        "Laura, de Peluquería Ana, te ha contestado en el chat el 14 de diciembre de 2026 a las 13:00:",
        "",
        "Lleva 2 archivos, que se abren en el chat.",
    ]


def test_an_answer_without_a_name_says_the_business_answered(clock, after_commit, salon):
    chat = asked()

    after_commit(lambda: answer(chat, actor=None))

    assert mail.outbox[0].body.splitlines()[0] == (
        "Peluquería Ana te ha contestado en el chat el 14 de diciembre de 2026 a las 13:00:"
    )


def test_a_customer_who_stopped_the_emails_gets_none(clock, after_commit, salon, laura):
    chat = asked()
    Conversation.objects.filter(pk=chat.pk).update(unsubscribed_at=NOON - minutes(10))

    sent = after_commit(lambda: answer(chat))

    assert mail.outbox == []
    assert (kept(sent).email_status, kept(sent).email_due_at) == ("", None)
    assert first_due() is None


def test_a_demo_sends_none(clock, after_commit, salon, laura):
    Hub.objects.filter(slug=A.key).update(is_demo=True)

    sent = after_commit(lambda: answer(asked()))

    assert mail.outbox == []
    assert kept(sent).email_status == ""


def test_the_customer_s_own_messages_send_nothing(clock, after_commit, salon):
    chat = asked()
    assert Message.objects.get(conversation=chat).email_status == ""
    assert first_due() is None


# ── Sent again when it did not leave ───────────────────────────────────────────────────────────────────────────────


def test_a_mail_server_that_fails_sends_it_again_the_next_minute_as_the_same_email(
    clock, after_commit, salon, laura, monkeypatch
):
    handed = mail_server(monkeypatch, business_mail.UNAVAILABLE)
    sent = after_commit(lambda: answer(asked()))

    assert (mail.outbox, kept(sent).email_status, kept(sent).email_tries) == ([], "queued", 1)
    assert first_due() == NOON + minutes(1)
    clock(NOON + minutes(1))
    assert sweep(after_commit).queued == 1

    assert len(mail.outbox) == 1
    assert [letter.key for letter in handed] == [sent.id, sent.id]
    assert (kept(sent).email_status, kept(sent).email_tries, first_due()) == ("sent", 2, None)


def test_each_new_try_waits_twice_as_long_and_it_gives_up_after_the_last(clock, after_commit, salon, laura, monkeypatch):
    mail_server(monkeypatch, *[business_mail.UNAVAILABLE] * reply_emails.TRIES)
    sent = after_commit(lambda: answer(asked()))
    now, waits = NOON, []
    while (due := first_due()) is not None:
        waits.append(due - now)
        clock(now := due)
        sweep(after_commit)

    assert waits == [minutes(2**tried) for tried in range(reply_emails.TRIES - 1)]
    assert (mail.outbox, kept(sent).email_status, kept(sent).email_tries) == ([], "failed", reply_emails.TRIES)


def test_an_address_that_takes_no_mail_is_not_tried_again(clock, after_commit, salon, laura, monkeypatch):
    handed = mail_server(monkeypatch, business_mail.REFUSED)

    sent = after_commit(lambda: answer(asked()))

    assert (len(handed), kept(sent).email_status, kept(sent).email_due_at, first_due()) == (1, "failed", None, None)


def test_an_email_whose_delivery_was_lost_leaves_with_the_next_run(clock, after_commit, salon, laura):
    sent = answer(asked())

    assert (kept(sent).email_status, first_due()) == ("queued", NOON + minutes(1))
    clock(NOON + minutes(1) - dt.timedelta(seconds=1))
    assert sweep(after_commit).queued == 0
    clock(NOON + minutes(1))
    assert sweep(after_commit).queued == 1
    assert len(mail.outbox) == 1


def test_what_a_delivery_took_is_not_taken_again_until_its_hold_ends(clock, salon, laura):
    sent = answer(asked())
    system = system_context(A)
    claim = get("chat.reply_email.claim")

    taken = claim(system, MessageRef(message_id=sent.id))
    again = claim(system, MessageRef(message_id=sent.id))

    assert (taken.claimed, taken.letter.to, again.claimed) == (True, CARMEN, False)
    assert first_due() == NOON + LEASE
    clock(NOON + LEASE)
    assert claim(system, MessageRef(message_id=sent.id)).claimed is True


def test_a_record_of_an_email_nobody_holds_changes_nothing(clock, salon, laura):
    sent = answer(asked())

    done = get("chat.reply_email.record")(system_context(A), ReplyRecordIn(message_id=sent.id))

    assert (done.status, kept(sent).email_status) == (None, "queued")
