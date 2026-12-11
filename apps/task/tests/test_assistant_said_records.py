"""A write of Tasks that takes a task, a project or a person of the team by the words a person said shows on its card the
one it found, never only those words: «comment on the task llamar» says «Task: Llamar al proveedor», «assign it to Ana»
says «Assigned to: Ana López». The card reads each of them as the write will find it, and the write checks them with
that same read before any card: words several fit, or none, draw no card and the model asks which one, and the yes holds
only for what the card showed (TASK-F01, TASK-F07, TASK-F08, TASK-F09, TASK-F10, TASK-F12, TASK-F13, BASE-F97)."""

import dataclasses

import pytest
from live.operations import get

from apps.staff.models import Member
from apps.task.models import Comment, Project, Task
from apps.task.tests.conftest import HUB_DB, ctx_for, make_member, make_project, make_task
from base import assistant
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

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


def words_cases(office: dict, task: str, project: str, person: str) -> list[tuple[str, dict, str]]:
    """Each write with each datum it takes by words said as ``task``, ``project`` or ``person``, and the kind of record
    those words name."""
    ice, opening = str(office["ice"].id), str(office["opening"].id)
    return [
        ("task.comment.add", {"task": task, "text": "Hecho"}, "task"),
        ("task.task.create", {"title": "Pedir sillas", "project": project}, "project"),
        ("task.task.create", {"title": "Pedir sillas", "parent": task}, "task"),
        ("task.task.create", {"title": "Pedir sillas", "assignee": person}, "person"),
        ("task.task.update", {"id": ice, "project": project}, "project"),
        ("task.task.assign", {"id": ice, "member": person}, "person"),
        ("task.project.create", {"code": "ref", "name": "Reformas", "owner": person}, "person"),
        ("task.project.update", {"id": opening, "owner": person}, "person"),
    ]


SEVERAL = {"task": "task.ambiguous_task", "project": "task.ambiguous_project", "person": "staff.ambiguous_member"}


def shown(write: str, arguments: dict, language: str) -> dict:
    card = assistant.cards.card(get(write), arguments, language, as_admin(language))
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


def test_words_several_records_fit_draw_no_card_and_the_model_hears_it(office):
    make_task("Llamar al gestor")
    make_project("p-terrace", "Apertura de la terraza")
    make_member("Ana", "Ruiz")
    for write, arguments, kind in words_cases(office, "llamar", "apertura", "ana"):
        before = state()
        plan = turn_as(as_admin(), call(write, arguments))
        no_card_but_the_model_hears(plan, SEVERAL[kind])
        assert state() == before, write


def test_words_no_record_fits_draw_no_card(office):
    for write, arguments, _ in words_cases(office, "postres", "postres", "marta"):
        plan = turn_as(as_admin(), call(write, arguments))
        no_card_but_the_model_hears(plan, "not_found")


def test_a_person_who_may_not_take_tasks_draws_no_card(office):
    """Ana left the team for a while (inactive): no card names her for a task or a project, as the write refuses her."""
    Member.objects.filter(pk=office["ana"].pk).update(status=Member.Status.INACTIVE)
    for write, arguments, kind in words_cases(office, "llamar", "apertura", "ana"):
        if kind == "person":
            no_card_but_the_model_hears(turn_as(as_admin(), call(write, arguments)), "invalid_field")


def test_whoever_may_run_a_write_without_seeing_the_tasks_still_gets_its_card(office):
    """A role of the business's own with every permission of Tasks but «View their own tasks»: commenting, creating a
    task and creating a project with what they say by words draw their cards, as the writes would run for them."""
    admin = as_admin()
    no_view = dataclasses.replace(admin, permissions=frozenset(admin.permissions) - {"task.view"})
    mine = {"task.comment.add", "task.task.create", "task.project.create"}
    for write, arguments, expected in found_cases(office):
        if write in mine:
            plan = turn_as(no_view, call(write, arguments))
            assert plan["confirm"] is not None, (write, plan["executed"])
            said = {field["name"]: field["value"] for field in plan["confirm"]["fields"]}
            assert {name: said.get(name) for name in expected} == expected, write


def test_with_nothing_said_but_the_new_task_the_card_is_drawn():
    """Positive control of the optional data: no project, parent task or person said, nothing to find."""
    plan = turn_as(as_admin(), call("task.task.create", {"title": "Pedir sillas"}))
    assert plan["confirm"]["operation"] == "task.task.create"


def test_whoever_may_not_manage_projects_hears_so_and_no_owner_is_named(office):
    """Tasks asks for no approvals: an employee, who does not manage projects, is not offered the write at all, so no
    card names the owner said."""
    plan = turn_as(ctx_for("hub_employee"), call("task.project.create", {"code": "ref", "name": "Reformas", "owner": "ana"}))
    assert (plan["confirm"], plan["pending"]) == (None, [])
    assert [(row["outcome"], row["code"]) for row in plan["executed"]] == [("refused", "not_available")]


def test_the_yes_assigns_nobody_when_another_person_fits_the_name_better_before_it(office):
    """«ana gil» showed «Ana Gil Pérez»; before the yes somebody adds «Ana Gil» to the team (the same name wins over one
    that holds it): the yes assigns neither, and the card it shows now names the new one."""
    make_member("Ana", "Gil Pérez")
    done = yes_to_its_card(
        as_admin(), "task.task.assign", {"id": str(office["ice"].id), "member": "ana gil"},
        meanwhile=lambda: make_member("Ana", "Gil"),
    )
    assert done["executed"] == []
    assert [(f["name"], f["value"]) for f in done["confirm"]["fields"] if f["name"] == "member"] == [("member", "Ana Gil")]
    assert Task.objects.get(pk=office["ice"].pk).assigned_to_id is None


def test_the_yes_assigns_the_person_its_card_showed(office):
    """Positive control: nothing changed between the card and the yes."""
    done = yes_to_its_card(as_admin(), "task.task.assign", {"id": str(office["ice"].id), "member": "ana"})
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert Task.objects.get(pk=office["ice"].pk).assigned_to_id == office["ana"].pk
