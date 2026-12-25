"""What every write on a task shares: one on a task that does not exist, or that the caller does not see, is a «does
not exist» that writes nothing and says nothing."""

import pytest
from live.errors import NotFound, PermissionDenied

from apps.task.models import Comment
from base.api_keys import KeyCaller

from .conftest import HUB_DB, ctx_for, make_task
from .test_services import as_employee, as_manager, events, run

pytestmark = HUB_DB


GHOST_WRITES = [
    ("task.task.update", {"priority": "urgent"}),
    ("task.task.set_status", {"status": "blocked"}),
    ("task.task.complete", {}),
    ("task.task.assign", {"member": "Ana"}),
    ("task.task.assign", {}),
    ("task.task.delete", {}),
    ("task.comment.add", {"text": "Seen it"}),
]


@pytest.mark.parametrize("by", ["id", "number", "title"])
@pytest.mark.parametrize(("name", "extra"), GHOST_WRITES)
def test_a_write_on_a_task_that_does_not_exist_is_refused_and_says_nothing(team, name, extra, by):
    """The old module reported an assignment of a missing task as done, and the
    database's own words for a comment on one; here every write is a «does not exist», with no event."""
    real = make_task("Real one", number="TSK-20261014-0001")
    key = "task_id" if name.startswith("task.comment.") else "id"
    reference = {"id": {key: "0190c1d2-0000-7000-8000-000000000000"}, "number": {"task": "TSK-20261014-0999"}}
    reference["title"] = {"task": "ghost"}
    with pytest.raises(NotFound) as caught:
        run(name, {**reference[by], **extra}, ctx=as_manager(team))
    assert caught.value.message == "That task does not exist in this business."
    assert events() == [] and not Comment.objects.exists()
    real.refresh_from_db()
    assert (real.status, real.priority, real.assigned_to_id) == ("todo", "medium", None)


# The frontier: a colleague's task does not exist for an employee, whatever door they knock on


FOREIGN_DOORS = [
    ("task.task.detail", {}),
    ("task.task.subtasks", {}),
    ("task.comment.list", {}),
    ("task.task.update", {"priority": "urgent"}),
    ("task.task.set_status", {"status": "blocked"}),
    ("task.task.complete", {}),
    ("task.task.assign", {"to_me": True}),
    ("task.comment.add", {"text": "Seen it"}),
]


@pytest.mark.parametrize("by", ["id", "number", "title"])
@pytest.mark.parametrize(("name", "extra"), FOREIGN_DOORS)
def test_an_employee_cannot_reach_a_colleagues_task_by_any_door(team, name, extra, by):
    other = make_task("Ana's secret", number="TSK-20261014-0777", assigned_to=team["ana"])
    key = "task_id" if name.startswith("task.comment.") else "id"
    reference = {"id": {key: str(other.id)}, "number": {"task": other.number}, "title": {"task": "ana's secret"}}[by]
    with pytest.raises(NotFound):
        run(name, {**reference, **extra}, ctx=as_employee(team))
    other.refresh_from_db()
    assert (other.status, other.priority, other.assigned_to_id) == ("todo", "medium", team["ana"].id)
    assert events() == [] and not Comment.objects.exists()
    # Positive control: the manager reaches the same task through the same door.
    run(name, {**reference, **extra}, ctx=as_manager(team))


# Who sees every task but changes only their own; an automation has none of its own and changes any


CHANGES = [(name, extra) for name, extra in GHOST_WRITES if name != "task.task.delete"]
SEES_ALL_CHANGES_OWN = {"task.view", "task.view_all", "task.change"}


def _as(caller, team):
    actors = {
        "person": team["worker"],
        "api_key": KeyCaller(key_id="k", name="Till", prefix="erpk_live_x", owner=team["worker"].get_username()),
    }
    return ctx_for(actor=actors[caller], permissions=SEES_ALL_CHANGES_OWN)


@pytest.mark.parametrize("caller", ["person", "api_key"])
@pytest.mark.parametrize(("name", "extra"), CHANGES)
def test_who_changes_only_their_own_is_refused_a_colleagues_task(team, name, extra, caller):
    other = make_task(assigned_to=team["boss_member"])
    with pytest.raises(PermissionDenied) as caught:
        run(name, {"task": other.number, **extra}, ctx=_as(caller, team))
    assert caught.value.message == "You can only change your own tasks."
    assert events() == [] and not Comment.objects.exists()


@pytest.mark.parametrize(("name", "extra"), CHANGES)
def test_an_automation_changes_any_task_only_with_the_permission(team, name, extra):
    task = make_task(assigned_to=team["boss_member"])
    data = {"task": task.number, **extra}
    automation = "flow_run:0190c1d2-0000-7000-8000-000000000000"
    with pytest.raises(PermissionDenied):
        run(name, data, ctx=ctx_for(actor=automation, permissions={"task.view", "task.view_all"}))
    assert events() == []
    run(name, data, ctx=ctx_for(actor=automation, permissions=SEES_ALL_CHANGES_OWN))
    assert events() != []
