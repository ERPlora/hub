"""An automation changes any task of the business (WORKBOOK FLOW-F12, TASK-F05 to TASK-F08, TASK-F10).

A step runs with the permission of its own operation, which for Tasks is the one over «their own» tasks. An automation
has no staff record and creates tasks in nobody's name, so no task is its own: what the business granted it reaches
every task. Whoever grants it needs the permission over any task, so nobody reaches through it what they may not.
"""

import pytest
from live.errors import PermissionDenied

from apps.flow import queries, recipes
from apps.flow.models import Flow
from apps.task.models import Comment, Task
from apps.task.tests.conftest import make_member, make_task

from .conftest import A, HUB_DB, ctx_for, make_flow, run

pytestmark = HUB_DB

CREATE = "task.task.create"
COMMENT = "task.comment.add"
#: Every action over a task that exists and that an automation may be granted, with what the step sends.
CHANGES = {
    COMMENT: {"text": "On its way"},
    "task.task.update": {"priority": "urgent"},
    "task.task.set_status": {"status": "in_progress"},
    "task.task.complete": {},
    "task.task.assign": {"member": "Bea Ruiz"},
}
MANAGES_FLOWS = {"flow.view", "flow.manage", "task.view", "task.view_all", "task.change"}


def step(operation: str, **params) -> dict:
    return {"id": "s1", "kind": "command", "operation": operation, "params": params}


def run_flow(steps: list[dict], grants: list[str]):
    flow = make_flow(trigger_kind=Flow.Trigger.MANUAL, steps=steps, grants=grants)
    return run("flow.flow.run", {"id": str(flow.id)})


def test_it_comments_on_the_task_it_has_just_created():
    created = step(CREATE, title="Wish them a happy birthday")
    comment = {**step(COMMENT, task="steps.s1.number", text="Send the card"), "id": "s2"}
    result = run_flow([created, comment], [CREATE, COMMENT])
    assert (result.status, result.error_message) == ("succeeded", "")
    task = Task.objects.get()
    assert [(row.task_id, row.text, row.author_id) for row in Comment.objects.all()] == [(task.id, "Send the card", None)]


@pytest.mark.parametrize("operation", CHANGES)
def test_a_granted_action_reaches_a_colleagues_task(operation):
    make_member("Bea", "Ruiz")
    task = make_task(assigned_to=make_member("Ana", "López"))
    result = run_flow([step(operation, task=task.number, **CHANGES[operation])], [operation])
    assert (result.status, result.error_message) == ("succeeded", "")


@pytest.mark.parametrize("operation", CHANGES)
def test_an_action_not_granted_changes_nothing(operation):
    task = make_task()
    result = run_flow([step(operation, task=task.number, **CHANGES[operation])], [])
    assert (result.status, result.error_code) == ("failed", "flow.not_allowed")
    task.refresh_from_db()
    assert (task.status, task.priority, task.assigned_to_id, Comment.objects.count()) == ("todo", "medium", None, 0)


@pytest.mark.parametrize("operation", CHANGES)
def test_only_who_may_change_any_task_grants_changing_them(operation):
    flow = make_flow(trigger_kind=Flow.Trigger.MANUAL, steps=[step(operation)], grants=[])
    data = {"id": str(flow.id), "operations": [operation]}
    with pytest.raises(PermissionDenied):
        run("flow.flow.grant", data, ctx_for(permissions=MANAGES_FLOWS))
    flow.refresh_from_db()
    assert flow.grants == []
    run("flow.flow.grant", data, ctx_for(permissions=MANAGES_FLOWS | {"task.change_all"}))
    flow.refresh_from_db()
    assert flow.grants == [operation]


def test_only_who_may_change_any_task_turns_on_a_recipe_that_changes_them(monkeypatch):
    declared = {
        "id": "chase",
        "name": "Chase a task",
        "summary": "Comments on a task.",
        "description": "Leaves a comment on a task.",
        "trigger": {"kind": "manual"},
        "steps": [step(COMMENT, task="input.number", text="Any news?")],
        "grants": {COMMENT: "Leaves the comment."},
    }
    tasks = queries.catalog.active_apps(A)["task"]
    monkeypatch.setattr(recipes, "declarations", lambda _scope=None: [(tasks, declared)])
    with pytest.raises(PermissionDenied):
        run("flow.recipe.enable", {"recipe": "task/chase"}, ctx_for(permissions=MANAGES_FLOWS))
    assert not Flow.objects.exists()
    done = run("flow.recipe.enable", {"recipe": "task/chase"}, ctx_for(permissions=MANAGES_FLOWS | {"task.change_all"}))
    assert done.flow.grants == [COMMENT]
