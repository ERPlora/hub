"""hub#1208 and hub#1219 in Tasks: the yes to the card of a task said by its name touches only what that card showed.

The platform holds a yes to what its card read (``base/tests/test_assistant_yes_for_its_card.py``). In Tasks a task is
found by its number or its title alone (``resolve_task``) and a project by its code or its name alone
(``resolve_project``): a write that takes one by its name reads it on its card by that name, as the write will find it
(``names(…, by="task")``, ``names(…, by="project")``), and checks it before any card (``check``). The card says the task
or the project it found («Llamar al proveedor» when the person said «llamar»), a name two fit or none has draws no
card, and a yes after another one fits the name better runs nothing and shows the new card, as Demo (hub#1206), Menus
(hub#1217) and Modifiers (hub#1218) do (TASK-F05 to TASK-F08, TASK-F10, TASK-F11, TASK-F13, TASK-F14, BASE-F97). The
other records a write takes by the words said, a person of the team too, are checked the same way
(``tests/test_assistant_said_records.py``).
"""

import dataclasses

import pytest
from live.operations import get, registry

from apps.task.models import Comment, Project, Task
from apps.task.tests.conftest import HUB_DB, ctx_for, make_member, make_project, make_task
from apps.task.tests.test_integration_assistant import SCREENS, SCREENS_EN, task_writes
from base import cards

pytestmark = HUB_DB

BY_ITS_NAME = ("task.task.delete", {"task": "llamar"})

#: The writes of Tasks that take a task by its name (``TaskRefIn``), each checked with the task's read before its card.
ON_A_TASK = ("task.task.assign", "task.task.complete", "task.task.delete", "task.task.set_status", "task.task.update")
#: The writes that take a project by its name (``ProjectRefIn``), each checked with the project's read.
ON_A_PROJECT = ("task.project.delete", "task.project.update")
CHECKS = {
    **dict.fromkeys(ON_A_TASK, "task.task.detail"),
    **dict.fromkeys(ON_A_PROJECT, "task.project.detail"),
}
#: What each write checks before its card: its own task or project said by its name and then, in the order the write
#: finds them, the other records it takes by the words said (``queries/said.py``): the task commented on, a new task's
#: assignee, project and parent task, the project a task moves to, whom it is assigned to and a project's owner.
DECLARED_CHECKS = {
    **CHECKS,
    "task.comment.add": "task.comment.task",
    "task.task.create": ("task.task.assignee", "task.task.project", "task.task.parent"),
    "task.task.update": ("task.task.detail", "task.task.new_project"),
    "task.task.assign": ("task.task.detail", "task.task.member"),
    "task.project.create": "task.project.owner",
    "task.project.update": ("task.project.detail", "task.project.new_owner"),
}
#: Each write that takes a task or a project by its name beside the record it acts on, each checked with its own read
#: (``queries/said.py``): a task commented on, a new task's project and parent task, and the project a task moves to.
BESIDE = {
    "task.comment.add": ("task",),
    "task.task.create": ("parent", "project"),
    "task.task.update": ("project",),
}


def by_its_name(said: str) -> dict[str, dict]:
    """The data of each write that takes its task (``ON_A_TASK``) or its project (``ON_A_PROJECT``) by its name, with
    that task or project said as ``said``."""
    member = make_member("Ana", "López")
    return {
        "task.task.assign": {"task": said, "member_id": str(member.id)},
        "task.task.complete": {"task": said},
        "task.task.delete": {"task": said},
        "task.task.set_status": {"task": said, "status": "in_progress"},
        "task.task.update": {"task": said, "priority": "urgent"},
        "task.project.delete": {"project": said},
        "task.project.update": {"project": said, "color": "#AA3300"},
    }


def two(write: str) -> tuple[str, str, object]:
    """What ``write`` acts on: its datum, the name the card shows for the one that fits «llamar» or «apertura», and how
    to make another one with ``name``."""
    if write in ON_A_PROJECT:
        return "project", "Apertura del local", lambda name: make_project(_code(name), name)
    return "task", "Llamar al proveedor", lambda name: make_task(name)


def _code(name: str) -> str:
    return "p-" + name.lower().replace(" ", "-")[:20]


def said(write: str) -> str:
    return "apertura" if write in ON_A_PROJECT else "llamar"


def as_admin(language: str = "es"):
    return dataclasses.replace(ctx_for("hub_admin"), language=language)


def one(language: str, write: str) -> str:
    """What the list of tasks or of projects calls one, as the card titles it («Tarea», «Project»)."""
    screens = {"es": SCREENS, "en": SCREENS_EN}[language]
    word = screens["projects" if write in ON_A_PROJECT else "tasks"]["entity"]["one"]
    return word[:1].upper() + word[1:]


def fields_of(write: str, arguments: dict, language: str = "es") -> dict:
    card = cards.card(get(write), arguments, language, as_admin(language))
    return {field["name"]: field for field in card["fields"]}


def state() -> tuple:
    """Every task, comment and project, with what the writes here change."""
    return (
        sorted(
            Task.objects.values_list("title", "status", "priority", "assigned_to_id", "project__name", "parent__title")
        ),
        sorted(Comment.objects.values_list("task__title", "text")),
        sorted(Project.objects.values_list("name", "color")),
    )


@pytest.mark.parametrize("write", sorted(CHECKS))
def test_a_write_on_a_record_said_by_its_name_says_the_one_it_finds(write):
    """The card reads the task or the project by what was said, as the write will find it: its own title or name, even
    when only part of it was said, under the word its list calls one («Tarea: Llamar al proveedor»), never the words
    said («llamar»)."""
    datum, found, make = two(write)
    make(found)
    make("Pedir hielo" if datum == "task" else "Reforma del baño")
    for language in ("es", "en"):
        field = fields_of(write, by_its_name(said(write))[write], language)[datum]
        assert (field["value"], field["label"]) == (found, one(language, write)), (write, language)


def test_every_write_of_tasks_that_takes_a_task_or_a_project_by_its_name_is_here():
    """No assistant write that takes a task or a project by its name escapes these cases: it checks it as its own
    record, or beside it."""
    taking: dict[str, set[str]] = {}
    for op in task_writes():
        for datum in ("task", "project", "parent"):
            if datum in op.input.model_fields:
                taking.setdefault(op.name, set()).add(datum)
    expected = {write: {"task"} for write in ON_A_TASK} | {write: {"project"} for write in ON_A_PROJECT}
    for write, data in BESIDE.items():
        expected.setdefault(write, set()).update(data)
    assert taking == expected
    assert set(by_its_name("x")) == set(CHECKS)


def test_only_the_writes_that_take_a_record_by_its_name_check_it():
    """Ratchet: a check is a read before the card, which a write that takes no record by its name does not need (and
    whose refusal would hide its card): exactly these, each with the reads of what it takes by words."""
    declared = {op.name: cards.check_of(op) for op in registry.values() if op.app_label == "task"}
    assert {name: read for name, read in declared.items() if read is not None} == DECLARED_CHECKS


def beside(write: str, datum: str, said_as: str) -> dict:
    """The data of a write of ``BESIDE`` with its ``datum`` said as ``said_as``."""
    if write == "task.comment.add":
        return {"task": said_as, "text": "Hecho"}
    if write == "task.task.create":
        return {"title": "Pedir hielo", datum: said_as}
    return {"id": str(Task.objects.get(title="Llamar al proveedor").id), "project": said_as}


# ── A task or a project a write takes by its name beside the record it acts on ──────────────────────────────────────


# ── A record that comes by its id with the name of another one beside it (hub#1250) ──────────────────────────────────
# The write takes the task or the project by its id and never looks at the name beside it: the card neither reads nor
# shows it (``unless``, ``tests/test_marks.py``). Moving a task to a project is the other way round: the project said
# by its name wins over ``project_id``, so the card leaves the id unread.


def test_moving_a_task_names_only_the_project_said_by_its_name_whatever_id_comes_beside_it():
    """``task.task.update`` moves the task to the project said by its name, whatever ``project_id`` comes beside it:
    the card says that one, never the project of the id it will not use."""
    task = make_task("Llamar al proveedor")
    kept = make_project("p-reforma", "Reforma del baño")
    make_project("p-apertura", "Apertura")
    arguments = {"id": str(task.id), "project_id": str(kept.id), "project": "apertura"}
    shown = [field["value"] for field in cards.card(get("task.task.update"), arguments, "es", as_admin())["fields"]]
    assert ("Apertura" in shown, "Reforma del baño" in shown) == (True, False)

OTHER = {"task": ("Pedir hielo", "hielo"), "project": ("Reforma del baño", "reforma")}


def by_its_id_beside_another_name(write: str) -> dict:
    """The data of ``write`` with the id of the record that fits «llamar» or «apertura» and, beside it, a name only
    another one fits."""
    datum, found, make = two(write)
    record = make(found)
    other, word = OTHER[datum]
    make(other)
    return {**by_its_name(word)[write], "id": str(record.id)}


@pytest.mark.parametrize("write", sorted(CHECKS))
def test_a_record_that_comes_by_its_id_names_no_other_one_said_beside_it(write):
    card = cards.card(get(write), by_its_id_beside_another_name(write), "es", as_admin())
    assert OTHER[two(write)[0]][0] not in [field["value"] for field in card["fields"]]


