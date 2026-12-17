"""The conversations erased a year after their last message (CHAT-F23).

A scheduled task of every day, on demand: its ``pending`` says when the oldest conversation turns 365 days since its
last message. Each run erases the conversations due, the oldest first and a batch at a time, with their messages, their
files and the block of each email none of whose conversations is left, and says so of each; it sends the transcript to
nobody. One whose file the store cannot delete stays, whole, for the next run. Running it again changes nothing.
"""

import datetime as dt

import pytest
from django.core import mail
from django.core.files.storage import storages
from live.context import system_context

from apps.chat import events as names
from apps.chat.models import Attachment, BlockedEmail, Conversation, Message
from apps.chat.schemas import NoIn
from apps.chat.schemas.conversations import ExpireOut
from apps.chat.services import erasure
from base import scheduler

from .conftest import (
    HUB_DB,
    NOON,
    A,
    assert_task_operations,
    blocked,
    conversation,
    events,
    photo_in_store,
    run,
    store_cannot_delete,
    written,
)

pytestmark = HUB_DB

NEXT = "chat.conversation.next_expiry"
EXPIRE = "chat.conversation.expire"
YEAR = dt.timedelta(days=365)
ANA = "ana@cliente.example"


def days(count: float) -> dt.timedelta:
    return dt.timedelta(days=count)


def last_written(days_ago: float, email: str = ANA) -> Conversation:
    """A conversation whose last message was written ``days_ago`` days before noon."""
    return conversation(email, last_message_at=NOON - days(days_ago))


def first_due() -> dt.datetime | None:
    return run(NEXT, {}, system_context(A)).at


def expire() -> int:
    return run(EXPIRE, {}, system_context(A)).count


def left() -> list:
    return list(Conversation.objects.order_by("last_message_at").values_list("id", flat=True))


def test_declarations():
    assert_task_operations(NEXT, [(EXPIRE, NoIn, ExpireOut)])


def test_the_task_runs_once_a_day_on_demand():
    [task] = [task for task in scheduler.tasks() if task.app_label == "chat" and task.name == "expiry"]
    first = scheduler.next_after(task.cron, NOON)

    assert (task.operation, task.pending, task.paced_by_use) == (EXPIRE, NEXT, False)
    assert scheduler.next_after(task.cron, first) - first == days(1)


# ── When it is due ─────────────────────────────────────────────────────────────────────────────────────────────────


def test_without_conversations_it_says_no_time(clock):
    assert first_due() is None


def test_the_oldest_conversation_is_due_365_days_after_its_last_message(clock):
    last_written(3, "luis@correo.example")
    last_written(10)
    last_written(1, "eva@correo.example")

    assert first_due() == NOON - days(10) + YEAR


# ── What goes ──────────────────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.usefixtures("hub_files")
def test_a_conversation_past_365_days_goes_with_its_messages_and_files_and_a_younger_one_stays(clock):
    gone = last_written(366)
    path = photo_in_store(gone)
    turned = last_written(365, "luis@correo.example")
    kept = last_written(364, "eva@correo.example")
    written(kept, "Hola")

    assert expire() == 2

    assert storages["hub_files"].exists(path) is False
    assert left() == [kept.id]
    assert list(Message.objects.values_list("conversation_id", flat=True)) == [kept.id]
    assert not Attachment.objects.exists()
    assert sorted(event["id"] for event in events(names.CONVERSATION_ERASED)) == sorted([str(gone.id), str(turned.id)])
    assert mail.outbox == []
    assert first_due() == NOON - days(364) + YEAR


def test_running_it_again_changes_nothing(clock):
    last_written(400)

    assert [expire() for _ in range(2)] == [1, 0]
    assert len(events(names.CONVERSATION_ERASED)) == 1
    assert first_due() is None


def test_each_run_erases_a_batch_the_oldest_first_and_the_next_run_the_rest(clock, monkeypatch):
    monkeypatch.setattr(erasure, "RUN_BATCH", 2)
    newest = last_written(366, "luis@correo.example")
    last_written(368)
    last_written(367, "eva@correo.example")

    assert expire() == 2
    assert left() == [newest.id]
    assert first_due() == NOON - days(366) + YEAR
    assert expire() == 1
    assert left() == []


# ── The block of its email ─────────────────────────────────────────────────────────────────────────────────────────


def test_the_block_of_an_email_with_no_conversation_left_goes_with_it(clock):
    blocked(last_written(366, "Ana@Cliente.example"))

    assert expire() == 1

    assert not BlockedEmail.objects.exists()


def test_the_block_of_an_email_with_another_conversation_left_stays(clock):
    blocked(last_written(366))
    kept = last_written(20, "Ana@Cliente.example")

    assert expire() == 1

    assert left() == [kept.id]
    assert list(BlockedEmail.objects.values_list("email", flat=True)) == [ANA]


# ── A file the store cannot delete ─────────────────────────────────────────────────────────────────────────────────


@pytest.mark.usefixtures("hub_files")
def test_a_conversation_whose_file_the_store_cannot_delete_stays_and_the_next_run_erases_it_whole(
    clock, monkeypatch, caplog
):
    stuck = last_written(367)
    first, second = photo_in_store(stuck, "chat/one"), photo_in_store(stuck, "chat/two")
    other = last_written(366, "luis@correo.example")
    store = storages["hub_files"]
    delete = store.delete
    store_cannot_delete(monkeypatch, second)

    assert expire() == 1

    assert left() == [stuck.id]
    assert Attachment.objects.filter(message__conversation=stuck).count() == 2
    assert store.exists(second)
    assert events(names.CONVERSATION_ERASED) == [{"id": str(other.id)}]
    assert f"a file of the conversation {stuck.id} could not be deleted" in caplog.text

    monkeypatch.setattr(store, "delete", delete)

    assert expire() == 1

    assert left() == []
    assert not Attachment.objects.exists()
    assert (store.exists(first), store.exists(second)) == (False, False)
    assert [event["id"] for event in events(names.CONVERSATION_ERASED)] == [str(other.id), str(stuck.id)]
