"""When the deliveries left half-way have something to do (WHATSAPP_INBOX-F10, F11, F29–F33).

The task ``resume_deliveries`` names, as its ``pending``, ``whatsapp_inbox.delivery.next_resume``: the first time a
message, a template or the deletion of a number or of a template, handed to erplora.com after the COMMIT, has been on
its way longer than ``STUCK_AFTER`` (2 minutes), read from the same rows the task takes; none when nothing is on its
way. So the worker never enters the business for it while every delivery has ended, and comes when the first one is
left stuck. Sending, erasing a number, saving or deleting a template and an answer of erplora.com that leaves a message
to retry record their event, whose notice brings the visit that works the time out again.
"""

import datetime as dt

import pytest
import respx
from live.context import system_context
from live.operations import get

from apps.whatsapp_inbox.events import MESSAGE_SENT
from apps.whatsapp_inbox.models.templates import Template
from apps.whatsapp_inbox.queries.scheduled_pending import STUCK_AFTER
from apps.whatsapp_inbox.tests.conftest import (
    A,
    HUB_DB,
    NOW,
    answering,
    connect,
    conv,
    ctx_for,
    events,
    ready,
    run,
    send,
    stored,
    template,
)
from base import scheduler
from base.models.scheduler import TaskSchedule
from base.tenancy.context import current_alias

pytestmark = HUB_DB

NEXT = "whatsapp_inbox.delivery.next_resume"
TASK = "resume_deliveries"
INBOX = frozenset({"whatsapp_inbox"})


def later(minutes: int) -> dt.datetime:
    return NOW + dt.timedelta(minutes=minutes)


def first() -> dt.datetime | None:
    return run(NEXT, {}, system_context(A)).at


def next_run() -> dt.datetime | None:
    return TaskSchedule.objects.get(app_label="whatsapp_inbox", name=TASK).next_run


def created_template() -> Template:
    out = run(
        "whatsapp_inbox.template.create",
        {
            "name": "recordatorio_cita",
            "language": "es",
            "category": "UTILITY",
            "body": "Hola {{1}}, te esperamos el {{2}}.",
            "body_examples": ["Ana", "viernes"],
            "submit_key": "0199e4f0-0000-7000-8000-000000000001",
        },
    )
    return Template.objects.get(pk=out.id)


@pytest.fixture
def move(monkeypatch, fixed_clock):
    """``move(instant)``: the inbox's clock at ``instant`` from now on."""

    def to(instant: dt.datetime) -> dt.datetime:
        monkeypatch.setattr(fixed_clock, "now", lambda: instant)
        return instant

    return to


@pytest.fixture
def worker(monkeypatch):
    # Inside the test's transaction a released connection could not be opened again.
    monkeypatch.setattr(scheduler, "close_old_connections", lambda: None)


def test_the_resume_runs_on_demand_at_most_every_five_minutes():
    [task] = [task for task in scheduler.tasks() if task.app_label == "whatsapp_inbox" and task.name == TASK]

    assert (task.name, task.cron, task.pending) == (TASK, "*/5 * * * *", NEXT)


def test_only_the_system_reads_when_it_has_work():
    op = get(NEXT)

    assert (op.kind, op.expose_api) == ("query", False)
    assert not ctx_for("hub_owner").has(op.permission)


def test_with_nothing_on_its_way_it_says_no_time():
    ready()  # a message received is never handed to erplora.com

    assert first() is None


def test_a_message_not_handed_over_has_work_two_minutes_after_it_was_sent():
    send({"id": str(ready().id), "text": "Hola"})

    assert first() == NOW + STUCK_AFTER == later(2)


@respx.mock
def test_a_message_erplora_took_leaves_no_time(delivered):
    answering()
    out = delivered(lambda: send({"id": str(ready().id), "text": "Hola"}))

    assert stored(out).status == "sent"
    assert first() is None


@respx.mock
def test_a_message_erplora_did_not_answer_has_work_two_minutes_after_that_answer(delivered, move):
    out = send({"id": str(ready().id), "text": "Hola"})
    answering(status=503, body={"code": "whatsapp.saas_unavailable"})
    move(later(1))
    delivered(lambda: run("whatsapp_inbox.message.retry", {"id": str(out.id)}))

    assert stored(out).status == "sending"
    assert first() == later(3)


def test_a_number_erased_and_not_yet_forgotten_at_erplora_has_work_two_minutes_later():
    run("whatsapp_inbox.conversation.erase", {"id": str(ready().id)})

    assert first() == later(2)


def test_a_template_not_yet_registered_has_work_two_minutes_after_it_was_saved():
    connect()
    created_template()

    assert first() == later(2)


def test_a_template_deleted_here_and_not_yet_at_meta_has_work_two_minutes_later():
    connect(templates=[template("recordatorio")])
    run("whatsapp_inbox.template.delete", {"id": str(Template.objects.get(name="recordatorio").id)})

    assert first() == later(2)


def test_the_first_of_everything_on_its_way(move):
    conversation = ready()
    move(later(7))
    created_template()
    move(later(5))
    run("whatsapp_inbox.template.delete", {"id": str(Template.objects.get(name="recordatorio").id)})
    move(later(6))
    send({"id": str(conversation.id), "text": "Hola"})
    move(later(4))
    run("whatsapp_inbox.conversation.erase", {"id": str(conversation.id)})

    assert first() == later(4) + STUCK_AFTER


def test_with_nothing_on_its_way_the_task_keeps_no_time():
    ready()
    scheduler.sync(NOW)

    scheduler.refresh(NOW, scope=A, active=INBOX)

    assert next_run() is None


@respx.mock
@pytest.mark.usefixtures("worker")
def test_a_message_left_on_its_way_brings_the_task_and_is_handed_to_erplora_then(move, django_capture_on_commit_callbacks):
    out = send({"id": str(ready().id), "text": "Hola"})  # its delivery after the COMMIT never ran
    assert events(MESSAGE_SENT) == [{"id": str(out.id), "conversation_id": str(conv().id)}]
    scheduler.sync(NOW)

    scheduler.refresh(NOW, scope=A, active=INBOX)
    assert next_run() == later(5)  # the first time of its cron once it has waited 2 minutes

    route = answering()
    due = move(later(5))
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        assert scheduler.run_due(due, scope=A, active=INBOX) == [f"whatsapp_inbox.{TASK}"]

    assert (route.call_count, stored(out).status) == (1, "sent")
    scheduler.refresh(due, scope=A, active=INBOX)
    assert next_run() is None
