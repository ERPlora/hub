"""A write of Automations sent twice by the same attempt (FLOW-F09, FLOW-F06, FLOW-F15): the answer of the first was lost
on its way, and the screen sends it again with its key. The retry gets what the first made: the automation is there
once, its copy is there once and «Run now» ran it once."""

import pytest
from live.errors import Conflict
from live.models import OutboxEvent

from apps.flow.models import Draft, Flow, FlowRun
from apps.task.models import Task
from base.tests.sent_twice import sent_twice

from .conftest import HUB_DB, TASK_STEP, ctx_for, make_draft, make_flow, run

pytestmark = HUB_DB
KEY = "attempt-0190c5a0-0001"


def created(name: str) -> int:
    return OutboxEvent.objects.filter(name=name).count()


def create(**more):
    return run("flow.flow.create", {"name": "Weekly order", "steps": [TASK_STEP], **more})


# Create (FLOW-F09)


def test_an_automation_created_again_by_the_same_attempt_is_created_once():
    first, again = sent_twice("flow.flow.create", create, KEY)
    assert (again.id, again.name) == (first.id, "Weekly order")
    assert Flow.objects.count() == 1
    assert created("flow.flow.created") == 1


def test_the_draft_it_is_created_from_is_used_once():
    draft = make_draft()
    first = create(draft_id=str(draft.id), attempt_key=KEY)
    assert create(draft_id=str(draft.id), attempt_key=KEY).id == first.id
    assert Draft.objects.get().status == Draft.Status.USED
    assert created("flow.draft.used") == 1


def test_an_automation_without_a_key_or_with_another_is_another_automation():
    create(attempt_key=KEY)
    create(attempt_key=f"{KEY}-other")
    create()
    assert Flow.objects.count() == 3


def test_the_key_with_other_content_is_refused_naming_the_automation_made():
    create(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        create(name="Monthly order", attempt_key=KEY)
    assert refused.value.code == "flow.attempt_key_reused"
    assert refused.value.message == (
        "The automation Weekly order was already created, as it was before your latest changes. Find it in "
        "Automations: saving again creates another one."
    )
    assert Flow.objects.count() == 1


def test_the_refusal_is_said_in_the_persons_language():
    create(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        run("flow.flow.create", {"name": "Pedido mensual", "attempt_key": KEY}, ctx_for(language="es"))
    assert refused.value.message == (
        "La automatización Weekly order ya se creó, tal como estaba antes de tus últimos cambios. Búscala en "
        "Automatizaciones: si vuelves a guardar se creará otra."
    )


# Copy (FLOW-F06)


def duplicate(flow: Flow, **more):
    return run("flow.flow.duplicate", {"id": str(flow.id), **more})


def test_a_copy_made_again_by_the_same_attempt_is_made_once():
    flow = make_flow("Welcome")
    first, again = sent_twice("flow.flow.duplicate", lambda **key: duplicate(flow, **key), KEY)
    assert (again.id, again.name) == (first.id, "Copy of Welcome")
    assert Flow.objects.count() == 2
    assert created("flow.flow.created") == 1


def test_a_copy_without_a_key_or_with_another_is_another_copy():
    flow = make_flow("Welcome")
    duplicate(flow, attempt_key=KEY)
    duplicate(flow, attempt_key=f"{KEY}-other")
    assert duplicate(flow).name == "Copy of Welcome (3)"


def test_the_key_of_a_copy_sent_for_another_automation_is_refused_naming_the_copy_made():
    duplicate(make_flow("Welcome"), attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        duplicate(make_flow("Birthday"), attempt_key=KEY)
    assert refused.value.code == "flow.attempt_key_reused"
    assert refused.value.message == "Copy of Welcome was already made: copying again makes another copy."
    assert not Flow.objects.filter(name="Copy of Birthday").exists()


# Run now (FLOW-F15)


def run_now(flow: Flow, **more):
    return run("flow.flow.run", {"id": str(flow.id), **more})


def test_a_run_sent_again_by_the_same_attempt_runs_once():
    flow = make_flow("Weekly order", trigger_kind=Flow.Trigger.MANUAL)
    first, again = sent_twice("flow.flow.run", lambda **key: run_now(flow, **key), KEY)
    assert (again.id, again.status) == (first.id, "succeeded")
    assert FlowRun.objects.count() == 1
    assert Task.objects.count() == 1
    assert created("flow.run.started") == 1


def test_a_run_without_a_key_or_with_another_is_another_run():
    flow = make_flow(trigger_kind=Flow.Trigger.MANUAL)
    run_now(flow, attempt_key=KEY)
    run_now(flow, attempt_key=f"{KEY}-other")
    run_now(flow)
    assert FlowRun.objects.count() == 3


def test_a_run_sent_again_after_its_automation_was_paused_answers_the_run_it_made():
    flow = make_flow(trigger_kind=Flow.Trigger.MANUAL)
    first = run_now(flow, attempt_key=KEY)
    run("flow.flow.set_enabled", {"id": str(flow.id), "enabled": False})
    assert run_now(flow, attempt_key=KEY).id == first.id
    assert FlowRun.objects.count() == 1


def test_a_run_sent_again_after_its_automation_changed_is_refused_and_runs_nothing():
    flow = make_flow("Weekly order", trigger_kind=Flow.Trigger.MANUAL)
    run_now(flow, attempt_key=KEY)
    run("flow.flow.update", {"id": str(flow.id), "steps": [TASK_STEP | {"params": {"title": "Order milk"}}]})
    with pytest.raises(Conflict) as refused:
        run_now(flow, attempt_key=KEY)
    assert refused.value.code == "flow.attempt_key_reused"
    assert refused.value.message == (
        "Weekly order already ran, as it was before your latest changes: running it again runs it once more."
    )
    assert FlowRun.objects.count() == 1
    assert Task.objects.count() == 1


def test_a_run_sent_again_with_another_input_is_refused():
    flow = make_flow("Weekly order", trigger_kind=Flow.Trigger.MANUAL)
    run_now(flow, input={"who": "Ana"}, attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        run_now(flow, input={"who": "Luis"}, attempt_key=KEY)
    assert refused.value.code == "flow.attempt_key_reused"
    assert FlowRun.objects.count() == 1
