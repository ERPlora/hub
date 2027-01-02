"""A write of Tasks that takes a task, a project or a person of the team by the words a person said shows on its card the
one it found, never only those words: «comment on the task llamar» says «Task: Llamar al proveedor», «assign it to Ana»
says «Assigned to: Ana López». The card reads each of them as the write will find it, and the write checks them with
that same read before any card: words several fit, or none, draw no card and the model asks which one, and the yes holds
only for what the card showed (TASK-F01, TASK-F07, TASK-F08, TASK-F09, TASK-F10, TASK-F12, TASK-F13, BASE-F97)."""

import dataclasses

import pytest
from live.operations import get

from apps.task.models import Comment, Project, Task
from apps.task.tests.conftest import HUB_DB, ctx_for, make_member, make_project, make_task
from base import cards

pytestmark = HUB_DB


@pytest.fixture
def office():
    """The task «Llamar al proveedor», the project «Apertura del local» and Ana López, each the only one its words fit;
    and the task «Pedir hielo», said by its id where the words are about something else."""
    return {
        "call": make_task("Llamar al proveedor"),
        "ice": make_task("Pedir hielo"),
        "opening": make_project("p-open", "Apertura del local"),
        "ana": make_member("Ana", "López"),
    }


def as_admin(language: str = "es"):
    return dataclasses.replace(ctx_for(), language=language)


def found_cases(office: dict) -> list[tuple[str, dict, dict]]:
    """Each write with what a person says of its records, and what its card says of each: the one it finds."""
    ice, opening = str(office["ice"].id), str(office["opening"].id)
    return [
        ("task.comment.add", {"task": "llamar", "text": "Hecho"}, {"task": "Llamar al proveedor"}),
        (
            "task.task.create",
            {"title": "Pedir sillas", "project": "apertura", "parent": "llamar", "assignee": "ana"},
            {"project": "Apertura del local", "parent": "Llamar al proveedor", "assignee": "Ana López"},
        ),
        ("task.task.update", {"id": ice, "project": "apertura"}, {"project": "Apertura del local"}),
        ("task.task.assign", {"id": ice, "member": "ana"}, {"member": "Ana López"}),
        ("task.project.create", {"code": "ref", "name": "Reformas", "owner": "ana"}, {"owner": "Ana López"}),
        ("task.project.update", {"id": opening, "owner": "ana"}, {"owner": "Ana López"}),
    ]


SEVERAL = {"task": "task.ambiguous_task", "project": "task.ambiguous_project", "person": "staff.ambiguous_member"}


def shown(write: str, arguments: dict, language: str) -> dict:
    card = cards.card(get(write), arguments, language, as_admin(language))
    return {field["name"]: field["value"] for field in card["fields"]}


def state() -> tuple:
    return (
        sorted(Task.objects.values_list("title", "assigned_to_id", "project__name", "parent__title")),
        sorted(Comment.objects.values_list("task__title", "text")),
        sorted(Project.objects.values_list("name", "owner_id")),
    )


def test_what_is_said_by_words_is_shown_as_what_the_write_finds(office):
    """«llamar» is «Llamar al proveedor», «apertura» is «Apertura del local», «ana» is «Ana López»: in Spanish and in
    English, never the words said."""
    for write, arguments, expected in found_cases(office):
        for language in ("es", "en"):
            said = shown(write, arguments, language)
            assert {name: said.get(name) for name in expected} == expected, (write, language)


