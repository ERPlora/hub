"""What a write of Tasks takes by the words a person said, found as that write finds it (BASE-F97): the task a comment
goes on, a new task's project, parent task and assignee, the project a task moves to, whom a task is assigned to and a
project's owner. The assistant's card names what each one finds, and the write checks them with the same read before
its card: words several records fit, or none, draw no card and the model asks which one. No tool and no route: each
read takes its data by the names its write gives them. A person of the team is Staff's, so each read of one asks for
the permission its write takes them with."""

from uuid import UUID

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.task.models import Project, Task
from apps.task.queries.reads import Caller, active_member, resolve_project, resolve_task
from apps.task.schemas.said import (
    AssigneeSaidIn,
    CommentTaskSaidIn,
    FoundOut,
    MemberSaidIn,
    NewOwnerSaidIn,
    NewProjectSaidIn,
    OwnerSaidIn,
    ParentSaidIn,
    ProjectSaidIn,
)

NOTHING_SAID = {"id": None, "name": ""}


def _task(task: Task) -> dict:
    return {"id": task.pk, "name": task.title}


def _project(project_id: UUID | None, said: str | None) -> dict:
    if project_id is None and said is None:
        return NOTHING_SAID
    project: Project = resolve_project(project_id, said)
    return {"id": project.pk, "name": project.name}


def _person(member_id: UUID | None, said: str | None) -> dict:
    if member_id is None and said is None:
        return NOTHING_SAID
    member = active_member(member_id, said)
    return {"id": member.pk, "name": f"{member.first_name} {member.last_name}".strip()}


@operation(
    "task.comment.task", kind="query", permission="task.view", input=CommentTaskSaidIn, output=FoundOut, ai=INTERNAL
)
def find_comment_task(ctx: OperationContext, data: CommentTaskSaidIn) -> dict:
    """The task a comment goes on, one its writer sees."""
    return _task(resolve_task(Caller(ctx), data.task_id, data.task))


@operation("task.task.project", kind="query", permission="task.view", input=ProjectSaidIn, output=FoundOut, ai=INTERNAL)
def find_task_project(ctx: OperationContext, data: ProjectSaidIn) -> dict:
    """A new task's project: the one of its id, else the one said; none said, none."""
    return _project(data.project_id, data.project)


@operation(
    "task.task.new_project", kind="query", permission="task.view", input=NewProjectSaidIn, output=FoundOut, ai=INTERNAL
)
def find_new_project(ctx: OperationContext, data: NewProjectSaidIn) -> dict:
    """The project a task moves to, said by its name; none said, none (the task keeps its own)."""
    return _project(None, data.project)


@operation("task.task.parent", kind="query", permission="task.view", input=ParentSaidIn, output=FoundOut, ai=INTERNAL)
def find_parent(ctx: OperationContext, data: ParentSaidIn) -> dict:
    """The task a new one is a subtask of, one the caller sees; none said, none."""
    if data.parent_id is None and data.parent is None:
        return NOTHING_SAID
    return _task(resolve_task(Caller(ctx), data.parent_id, data.parent))


@operation("task.task.assignee", kind="query", permission="task.add", input=AssigneeSaidIn, output=FoundOut, ai=INTERNAL)
def find_assignee(ctx: OperationContext, data: AssigneeSaidIn) -> dict:
    """The person a new task goes to; none said, none."""
    return _person(data.assigned_to_id, data.assignee)


@operation("task.task.member", kind="query", permission="task.change", input=MemberSaidIn, output=FoundOut, ai=INTERNAL)
def find_member(ctx: OperationContext, data: MemberSaidIn) -> dict:
    """The person a task is assigned to; none said, none (to the caller, or to nobody)."""
    return _person(data.member_id, data.member)


@operation(
    "task.project.owner", kind="query", permission="task.manage_project", input=OwnerSaidIn, output=FoundOut, ai=INTERNAL
)
def find_owner(ctx: OperationContext, data: OwnerSaidIn) -> dict:
    """The person who owns a new project; none said, none."""
    return _person(data.owner_id, data.owner)


@operation(
    "task.project.new_owner",
    kind="query",
    permission="task.manage_project",
    input=NewOwnerSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_new_owner(ctx: OperationContext, data: NewOwnerSaidIn) -> dict:
    """A project's new owner, said by their name; none said, none (the owner stays as it is)."""
    return _person(None, data.owner)
