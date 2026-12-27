"""A task or a comment sent twice by the same attempt (TASK-F01, F09, F10, F13): the answer of the first was lost on its
way, and the screen sends it again with its key. The retry gets what the first made and makes nothing else."""

import pytest
from live.errors import Conflict

from apps.task.models import Comment, Task, TaskCounter
from base.tests.sent_twice import sent_twice

from .conftest import HUB_DB, make_project, make_task
from .test_services import as_employee, events, run

pytestmark = HUB_DB
KEY = "attempt-0190c5a0-0001"


def create(ctx=None, **more):
    return run("task.task.create", {"title": "Restock", **more}, **({"ctx": ctx} if ctx else {}))


def comment(task, **more):
    return run("task.comment.add", {"task_id": str(task.id), "text": "On it", **more})


@pytest.mark.parametrize("inside", [None, "parent_id", "project_id"])
def test_a_task_created_again_by_the_same_attempt_is_created_once(inside):
    holder = {"parent_id": make_task, "project_id": make_project}.get(inside)
    named = {inside: str(holder().id)} if holder else {}
    first, again = sent_twice("task.task.create", lambda **key: create(**named, **key), KEY)
    assert (again.id, again.number) == (first.id, first.number)
    assert Task.objects.filter(title="Restock").count() == 1
    assert [name for name, _payload in events()] == ["task.task.created"]
    assert TaskCounter.objects.get().last_number == 1


def test_an_employee_gets_back_the_task_their_attempt_made(team):
    first, again = (create(as_employee(team), attempt_key=KEY) for _ in range(2))
    assert (again.id, again.created_by_name) == (first.id, "Bea Ruiz")


def test_a_task_created_again_is_the_one_made_even_if_its_person_left_the_team_since(team):
    ana = team["ana"]
    first = create(assigned_to_id=str(ana.id), attempt_key=KEY)
    type(ana).objects.filter(pk=ana.pk).update(status="inactive")
    assert create(assigned_to_id=str(ana.id), attempt_key=KEY).id == first.id


def test_a_task_without_a_key_or_with_another_is_another_task():
    create(attempt_key=KEY)
    create(attempt_key=f"{KEY}-other")
    create()
    assert Task.objects.count() == 3


def test_the_task_key_with_other_content_is_refused_naming_the_task_made():
    made = create(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        create(priority="high", attempt_key=KEY)
    assert refused.value.code == "task.attempt_key_reused"
    assert refused.value.message == (
        f"The task {made.number} was already created, as it was before your latest changes. Find it in Tasks: creating "
        "it again makes another one."
    )
    assert Task.objects.count() == 1


def test_a_comment_added_again_by_the_same_attempt_is_added_once():
    task = make_task()
    first, again = sent_twice("task.comment.add", lambda **key: comment(task, **key), KEY)
    assert again.id == first.id
    assert Comment.objects.count() == 1
    assert [name for name, _payload in events()] == ["task.comment.added"]


def test_a_comment_without_a_key_or_with_another_is_another_comment():
    task = make_task()
    comment(task, attempt_key=KEY)
    comment(task, attempt_key=f"{KEY}-other")
    comment(task)
    assert Comment.objects.count() == 3


def test_the_comment_key_with_other_content_is_refused_and_adds_nothing():
    task = make_task()
    comment(task, attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        comment(task, text="Done", attempt_key=KEY)
    assert refused.value.code == "task.attempt_key_reused"
    assert refused.value.message == (
        "Your comment was already added, as it was before your latest changes: it is in the task. Commenting again adds "
        "another one."
    )
    assert Comment.objects.count() == 1
