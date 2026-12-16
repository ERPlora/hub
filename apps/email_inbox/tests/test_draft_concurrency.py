"""A sent draft leaves once, whoever asks first (EMAIL_INBOX-F27): the screen when its notice ends, the worker's task,
a second tab or a repeated request, each in its own session with real row locks. «Undo» at the same moment either takes
it back before it leaves or is told it already left; never both."""

import datetime as dt
import uuid

import pytest
from django.utils import timezone
from live.errors import Conflict

from apps.email_inbox.models import AccountAccess, Draft, Message
from apps.email_inbox.services import sending
from base.tenancy.tests.concurrency import at_once

from .conftest import HUB_DB_COMMITTED, as_person, make_account, make_conversation, make_message, run, system

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("plan_with_room")]


@pytest.fixture(autouse=True)
def handed(monkeypatch) -> list:
    """What is handed to the accounts' servers after each COMMIT: kept here, nothing is sent."""
    kept: list = []
    monkeypatch.setattr(sending, "deliver", lambda scope, message_id: kept.append(message_id))
    return kept


@pytest.fixture
def luis(make_user):
    return make_user("luis", first_name="Luis")


@pytest.fixture
def on_its_way(luis):
    """A reply of Luis's, sent and due: its seconds to take it back are over."""
    account = make_account("citas@salon.example", people=(luis.person,))
    conversation = make_conversation(account, "lucia@cliente.example", subject="Cena")
    make_message(conversation, "m1@cliente.example", from_address="lucia@cliente.example", subject="Cena")
    payload = {
        "send_key": str(uuid.uuid4()),
        "version": 0,
        "conversation_id": str(conversation.id),
        "to": [{"address": "lucia@cliente.example"}],
        "text": "Sí",
    }
    draft = run("email_inbox.draft.save", payload, as_person(luis))
    run("email_inbox.draft.send", {"id": str(draft.id), "version": draft.version}, as_person(luis))
    Draft.objects.filter(pk=draft.id).update(send_at=timezone.now() - dt.timedelta(seconds=1))
    return draft


def now(luis, draft):
    return lambda: run("email_inbox.draft.send_now", {"id": str(draft.id)}, as_person(luis))


def outcome(result) -> str:
    return getattr(result, "code", "ok") if isinstance(result, Exception) else "ok"


def test_the_screen_and_the_worker_at_once_send_it_once(luis, on_its_way, handed):
    screen, worker = at_once(now(luis, on_its_way), lambda: system("email_inbox.draft.send_due", {}))

    assert outcome(screen) == "ok" and outcome(worker) == "ok"
    assert Message.objects.filter(direction="outbound").count() == 1
    assert (screen.left, screen.message_id) == (True, on_its_way.id)
    assert worker.emails in (0, 1)
    assert handed == [on_its_way.id]


def test_two_tabs_at_once_send_it_once(luis, on_its_way, handed):
    first, second = at_once(now(luis, on_its_way), now(luis, on_its_way))

    assert (first.message_id, second.message_id) == (on_its_way.id, on_its_way.id)
    assert Message.objects.filter(direction="outbound").count() == 1
    assert handed == [on_its_way.id]


def saving(person, payload):
    return lambda: run("email_inbox.draft.save", payload, as_person(person))


def undo(luis, draft):
    return lambda: run("email_inbox.draft.cancel_send", {"id": str(draft.id)}, as_person(luis))


def test_undo_at_the_same_moment_wins_or_is_told_it_left_never_both(luis, on_its_way):
    undone, sent = at_once(undo(luis, on_its_way), now(luis, on_its_way))

    left = Message.objects.filter(pk=on_its_way.id).exists()
    kept = Draft.objects.filter(pk=on_its_way.id, status=Draft.Status.DRAFT).exists()
    assert left != kept
    if left:
        assert (outcome(undone), outcome(sent)) == ("email_inbox.already_sent", "ok")
    else:
        assert (outcome(undone), outcome(sent)) == ("ok", "email_inbox.draft_taken_back")
        assert isinstance(sent, Conflict)


@pytest.fixture
def ana(make_user):
    return make_user("ana", first_name="Ana")


def test_undo_while_somebody_starts_another_reply_always_brings_it_back(luis, ana, on_its_way):
    """One reply at a time per conversation: the other person is refused while it is on its way, so «Undo» never
    finds a reply in its place and the email never leaves against the person's will."""
    conversation = Draft.objects.get(pk=on_its_way.id).conversation
    AccountAccess.objects.create(account=conversation.account, person=ana.person)
    start = {"send_key": str(uuid.uuid4()), "version": 0, "conversation_id": str(conversation.id), "text": "Yo"}
    undone, started = at_once(undo(luis, on_its_way), saving(ana, start))

    assert outcome(undone) == "ok"
    assert outcome(started) in ("email_inbox.reply_on_its_way", "email_inbox.draft_changed")
    assert Draft.objects.get(pk=on_its_way.id).status == Draft.Status.DRAFT
    assert Draft.objects.filter(conversation=conversation).count() == 1
    assert not Message.objects.filter(direction="outbound").exists()
