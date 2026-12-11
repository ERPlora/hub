"""The reads that find what a write of Tasks takes by the words a person said, as that write finds it: the task a comment
goes on, a new task's project, parent task and assignee, the project a task moves to, whom a task is assigned to and a
project's owner. One found, several or none; a datum that may be left out finds nothing when it is; a person who may
not take tasks is refused as the write refuses them; and each read asks for the permission its write asks for, never
for the one of seeing the tasks."""

import dataclasses

import pytest
from live.errors import Conflict, InvalidPayload, NotFound, PermissionDenied

from apps.staff.models import Member
from apps.task.tests.conftest import HUB_DB, ctx_for, make_member, make_project, make_task
from apps.task.tests.test_queries import run

pytestmark = HUB_DB

#: Each read of a task, with the names its write gives the task's id and its words.
TASK_READS = [("task.comment.task", "task_id", "task"), ("task.task.parent", "parent_id", "parent")]
#: Each read of a project, with the names its write gives the project's id and its words (moving a task takes none).
PROJECT_READS = [("task.task.project", "project_id", "project"), ("task.task.new_project", None, "project")]
#: Each read of a person of the team, with the names its write gives the person's id and their words, and the
#: permission the write takes them with.
PERSON_READS = [
    ("task.task.assignee", "assigned_to_id", "assignee", "task.add"),
    ("task.task.member", "member_id", "member", "task.change"),
    ("task.project.owner", "owner_id", "owner", "task.manage_project"),
    ("task.project.new_owner", None, "owner", "task.manage_project"),
]
OPTIONAL_READS = [read for read, *_ in PROJECT_READS + PERSON_READS] + ["task.task.parent"]


def found(read: str, data: dict, ctx=None) -> tuple:
    answer = run(read, data, ctx)
    return answer.id, answer.name


# ── A task: the one a comment goes on, and a new task's parent ────────────────────────────────────────────────────────


@pytest.mark.parametrize(("read", "by_id", "said"), TASK_READS)
def test_a_task_said_by_its_title_or_number_is_found_with_its_whole_title(read, by_id, said):
    task = make_task("Llamar al proveedor", number="TSK-20261211-0007")
    other = make_task("Pedir hielo")
    assert found(read, {said: "llamar"}) == (task.id, "Llamar al proveedor")
    assert found(read, {said: "TSK-20261211-0007"}) == (task.id, "Llamar al proveedor")
    assert found(read, {by_id: str(other.id), said: "llamar"}) == (other.id, "Pedir hielo")


@pytest.mark.parametrize(("read", "by_id", "said"), TASK_READS)
def test_a_title_two_tasks_fit_asks_which_one_and_one_none_has_is_not_found(read, by_id, said):
    make_task("Llamar al proveedor")
    make_task("Llamar al gestor")
    with pytest.raises(Conflict) as several:
        run(read, {said: "llamar"})
    with pytest.raises(NotFound) as none:
        run(read, {said: "postres"})
    assert (several.value.code, none.value.message) == ("task.ambiguous_task", "That task does not exist in this business.")


@pytest.mark.parametrize(("read", "by_id", "said"), TASK_READS)
def test_a_task_is_one_its_writer_sees(make_user, read, by_id, said):
    """An employee comments on, or hangs a subtask from, only the tasks they see (theirs): another person's is not there
    for them, as for the write."""
    bea = make_user("bea", role="hub_employee", first_name="Bea", last_name="Ruiz")
    mine = make_task("Llamar al proveedor", assigned_to=make_member("Bea", "Ruiz", user=bea.person))
    make_task("Llamar al gestor", assigned_to=make_member("Ana", "López"))
    employee = ctx_for("hub_employee", actor=bea)
    assert found(read, {said: "llamar"}, employee) == (mine.id, "Llamar al proveedor")
    with pytest.raises(NotFound):
        run(read, {said: "gestor"}, employee)


def test_the_task_a_comment_goes_on_has_to_be_said():
    with pytest.raises(ValueError, match="Say which task"):
        run("task.comment.task", {})


# ── A project: a new task's, and the one a task moves to ──────────────────────────────────────────────────────────────


@pytest.mark.parametrize(("read", "by_id", "said"), PROJECT_READS)
def test_a_project_said_by_its_name_or_code_is_found_with_its_whole_name(read, by_id, said):
    project = make_project("p-open", "Apertura del local")
    make_project("p-bath", "Reforma del baño")
    assert found(read, {said: "apertura"}) == (project.id, "Apertura del local")
    assert found(read, {said: "P-OPEN"}) == (project.id, "Apertura del local")


@pytest.mark.parametrize(("read", "by_id", "said"), PROJECT_READS)
def test_a_name_two_projects_fit_asks_which_one_and_one_none_has_is_not_found(read, by_id, said):
    make_project("p-open", "Apertura del local")
    make_project("p-terrace", "Apertura de la terraza")
    with pytest.raises(Conflict) as several:
        run(read, {said: "apertura"})
    with pytest.raises(NotFound) as none:
        run(read, {said: "postres"})
    assert (several.value.code, none.value.message) == (
        "task.ambiguous_project",
        "That project does not exist in this business.",
    )


def test_a_new_task_takes_the_project_of_its_id_whatever_name_comes_beside_it():
    kept = make_project("p-bath", "Reforma del baño")
    make_project("p-open", "Apertura")
    assert found("task.task.project", {"project_id": str(kept.id), "project": "apertura"}) == (kept.id, "Reforma del baño")


def test_a_task_moves_to_the_project_said_by_its_name_and_its_read_takes_no_id():
    """Moving a task takes the project said by its name over any ``project_id`` beside it: its read takes the name
    alone, so the check never reads an id the write leaves unread."""
    with pytest.raises(ValueError, match="project_id"):
        run("task.task.new_project", {"project_id": str(make_project().id)})


# ── A person of the team: whom a task is assigned to, and a project's owner ───────────────────────────────────────────


@pytest.mark.parametrize(("read", "by_id", "said", "permission"), PERSON_READS)
def test_a_person_said_by_their_name_is_found_with_their_full_name(read, by_id, said, permission):
    ana = make_member("Ana", "López")
    make_member("Bea", "Ruiz")
    assert found(read, {said: "ana"}) == (ana.id, "Ana López")
    if by_id:
        bea = Member.objects.get(first_name="Bea")
        assert found(read, {by_id: str(bea.id), said: "ana"}) == (bea.id, "Bea Ruiz")


@pytest.mark.parametrize(("read", "by_id", "said", "permission"), PERSON_READS)
def test_a_name_two_people_fit_asks_which_one_and_one_nobody_has_is_not_found(read, by_id, said, permission):
    make_member("Ana", "López")
    make_member("Ana", "Ruiz")
    with pytest.raises(Conflict) as several:
        run(read, {said: "ana"})
    with pytest.raises(NotFound) as none:
        run(read, {said: "marta"})
    assert (several.value.code, none.value.message) == (
        "staff.ambiguous_member",
        "That staff member does not exist in this business.",
    )


@pytest.mark.parametrize(("read", "by_id", "said", "permission"), PERSON_READS)
def test_a_person_who_may_not_take_tasks_is_refused_as_the_write_refuses_them(read, by_id, said, permission):
    make_member("Ana", "López", status=Member.Status.INACTIVE)
    with pytest.raises(InvalidPayload) as refused:
        run(read, {said: "ana"})
    assert (refused.value.code, refused.value.message) == ("invalid_field", "That person is not active in the team.")


@pytest.mark.parametrize("read", OPTIONAL_READS)
def test_a_datum_its_write_may_leave_out_finds_nothing_when_it_is_left_out(read):
    assert found(read, {}) == (None, "")


# ── Who may run them ──────────────────────────────────────────────────────────────────────────────────────────────────


#: Each read, the words its write says the record by, and the permission that write asks for.
EVERY_READ = [
    ("task.comment.task", "task", "task.change"),
    ("task.task.parent", "parent", "task.add"),
    ("task.task.project", "project", "task.add"),
    ("task.task.new_project", "project", "task.change"),
    *[(read, said, permission) for read, _, said, permission in PERSON_READS],
]
WORDS = {"task": "llamar", "parent": "llamar", "project": "apertura"}


@pytest.mark.parametrize(("read", "said", "permission"), EVERY_READ)
def test_a_record_is_found_by_whoever_may_run_its_write_and_only_by_them(read, said, permission):
    """The permission of its write, not that of seeing the tasks: a role of the business's own that may create or change
    tasks without «View their own tasks» finds what it says; every other permission of Tasks together does not."""
    make_task("Llamar al proveedor")
    make_project("p-open", "Apertura del local")
    make_member("Ana", "López")
    words = {said: WORDS.get(said, "ana")}
    admin = ctx_for()
    no_view = dataclasses.replace(admin, permissions=frozenset(admin.permissions) - {"task.view"})
    assert found(read, words, no_view)[1] in {"Llamar al proveedor", "Apertura del local", "Ana López"}
    without = dataclasses.replace(admin, permissions=frozenset(admin.permissions) - {permission})
    with pytest.raises(PermissionDenied) as refused:
        run(read, words, without)
    assert refused.value.permission == permission


@pytest.mark.parametrize(("read", "said"), [(read, said) for read, _, said, *_ in TASK_READS + PROJECT_READS + PERSON_READS])
def test_the_accountant_who_has_nothing_of_tasks_finds_nothing(read, said):
    make_task("Llamar al proveedor")
    make_project("p-open", "Apertura del local")
    make_member("Ana", "López")
    with pytest.raises(PermissionDenied):
        run(read, {said: "a"}, ctx_for("hub_accountant"))


def test_an_employee_finds_whom_a_task_goes_to_but_not_a_project_s_owner():
    """An employee creates and assigns tasks, and does not manage projects."""
    make_member("Ana", "López")
    employee = ctx_for("hub_employee")
    assert found("task.task.assignee", {"assignee": "ana"}, employee)[1] == "Ana López"
    assert found("task.task.member", {"member": "ana"}, employee)[1] == "Ana López"
    with pytest.raises(PermissionDenied):
        run("task.project.owner", {"owner": "ana"}, employee)
