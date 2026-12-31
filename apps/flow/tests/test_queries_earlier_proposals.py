"""How the changes the assistant asked for before in the same conversation stand (FLOW-F38)."""

import datetime as dt

import pytest
from django.utils import timezone
from live.operations import registry

from apps.flow.models import Flow, FlowRun, Question
from apps.flow.queries import earlier_proposals
from apps.flow.queries.reads import TURN

from .conftest import HUB_DB, ctx_for, make_flow

pytestmark = HUB_DB

CREATE = "customer.customer.create"
CHAT_ID = "0192f0c1-0000-7000-8000-000000000001"
STEPS = [{"id": "s1", "kind": "assistant", "prompt": "Help", "tools": [CREATE]}]


@pytest.fixture
def flow():
    return make_flow(trigger_kind=Flow.Trigger.MANUAL, steps=STEPS, grants=[CREATE])


def a_run(flow, conversation: str = CHAT_ID, **fields) -> FlowRun:
    return FlowRun.objects.create(
        flow=flow,
        flow_version=1,
        definition={"steps": STEPS},
        trigger_kind="manual",
        trigger_key=str(FlowRun.objects.count()),
        input={"conversation_id": conversation} if conversation else {},
        **fields,
    )


def proposed(flow, status: str, *, ago: dt.timedelta = dt.timedelta(minutes=5), made: bool | None = None, **run) -> Question:
    """A change the assistant asked for ``ago`` and how it stands; ``made``, how it went after the yes."""
    at = timezone.now() - ago
    log = [{"step": "s1", "outcome": "assistant_proposed", "operation": CREATE, "at": at.isoformat()}]
    log += [{"step": "s1", "outcome": "assistant_used", "operation": "task.task.create", "ok": True}]  # the notice to wait
    if made is not None:
        log += [{"step": "s1", "outcome": "assistant_used", "operation": CREATE, "ok": made}]
    ran = a_run(flow, log=log, **run)
    return Question.objects.create(
        run=ran, flow=flow, step_id="s1:1", title="x", status=status, created_at=at, expires_at=at + dt.timedelta(hours=72)
    )


@pytest.mark.parametrize(
    ("status", "made", "words"),
    [
        ("pending", None, "waits for the business's yes"),
        ("rejected", None, "the business said no"),
        ("expired", None, "nobody answered in time"),
        ("approved", True, "it is done"),
        ("approved", False, "could not be done"),
        ("approved", None, "could not be done"),
    ],
)
def test_each_one_is_said_with_how_it_stands(flow, status, made, words):
    proposed(flow, status, made=made)
    [line] = [line for line in earlier_proposals.told(a_run(flow)).splitlines() if CREATE in line]
    assert words in line


@pytest.mark.parametrize(("status", "made"), [("rejected", None), ("expired", None), ("approved", True), ("approved", False)])
def test_one_already_settled_is_asked_for_again_only_when_the_new_message_does(flow, status, made):
    """Also after one that was done: whoever booked on Friday may ask for another table on Sunday."""
    proposed(flow, status, made=made)
    [line] = [line for line in earlier_proposals.told(a_run(flow)).splitlines() if CREATE in line]
    assert "unless the new message expressly asks for" in line


def test_nothing_is_said_without_one_nor_outside_a_conversation(flow):
    assert earlier_proposals.told(a_run(flow)) == ""
    proposed(flow, "rejected", conversation="")
    assert earlier_proposals.told(a_run(flow, conversation="")) == ""


def test_the_run_s_own_another_conversation_s_and_an_old_one_are_left_out(flow):
    own = proposed(flow, "approved", made=True).run
    assert earlier_proposals.told(own) == ""
    Question.objects.all().delete()
    proposed(flow, "rejected", conversation="0192f0c1-0000-7000-8000-000000000002")
    proposed(flow, "rejected", ago=dt.timedelta(hours=73))
    assert earlier_proposals.told(a_run(flow)) == ""


def test_the_last_ones_are_said_oldest_first(flow):
    for minutes in range(1, earlier_proposals.MOST + 3):
        proposed(flow, "rejected" if minutes == 1 else "expired", ago=dt.timedelta(minutes=minutes))
    lines = [line for line in earlier_proposals.told(a_run(flow)).splitlines() if CREATE in line]
    assert len(lines) == earlier_proposals.MOST
    assert "said no" in lines[-1]


def test_only_a_change_of_the_same_data_that_still_waits_is_the_same(flow):
    op = registry[CREATE]
    held = {TURN: {"proposal": {"operation": CREATE, "arguments": '{"name": "Lucía"}'}}}
    waiting = proposed(flow, "pending", outputs=held)
    FlowRun.objects.filter(pk=waiting.run_id).update(status=FlowRun.Status.ASKING)
    now = a_run(flow)
    assert earlier_proposals.already_waits(ctx_for("hub_owner"), now, op, '{"name": "Lucía", "notes": ""}')
    assert not earlier_proposals.already_waits(ctx_for("hub_owner"), now, op, '{"name": "Ana"}')
    assert not earlier_proposals.already_waits(ctx_for("hub_owner"), now, op, "no JSON")
    assert not earlier_proposals.already_waits(ctx_for("hub_owner"), now, registry["customer.customer.update"], '{"name": "Lucía"}')
    Question.objects.update(status=Question.Status.REJECTED)
    assert not earlier_proposals.already_waits(ctx_for("hub_owner"), now, op, '{"name": "Lucía"}')
