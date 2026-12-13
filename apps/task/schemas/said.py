"""Schemas of the reads that find what a write of Tasks takes by the words a person said, each with the names that write
gives its data: the assistant's card reads them by those names, and the write checks them before its card."""

from uuid import UUID

from ninja import Field, Schema

from apps.task.schemas import D_MEMBER, D_PROJECT, D_TASK, NO_TASK, In, MemberName, Reference, _said_by


class CommentTaskSaidIn(In):
    task_id: UUID | None = Field(None, description="The id of the task the comment goes on.")
    task: Reference | None = Field(None, validate_default=True, description=D_TASK)

    _task_named = _said_by("task", "task_id", NO_TASK)


class ProjectSaidIn(In):
    project_id: UUID | None = Field(None, description="The id of the new task's project.")
    project: Reference | None = Field(None, description=D_PROJECT)


class NewProjectSaidIn(In):
    project: Reference | None = Field(None, description="The code or name of the project a task moves to.")


class ParentSaidIn(In):
    parent_id: UUID | None = Field(None, description="The id of the task a new one is a subtask of.")
    parent: Reference | None = Field(None, description="Its number or title, when its id is not known.")


class AssigneeSaidIn(In):
    assigned_to_id: UUID | None = Field(None, description="The id of the staff member a new task goes to.")
    assignee: MemberName | None = Field(None, description=D_MEMBER)


class MemberSaidIn(In):
    member_id: UUID | None = Field(None, description="The id of the staff member a task is assigned to.")
    member: MemberName | None = Field(None, description=D_MEMBER)


class OwnerSaidIn(In):
    owner_id: UUID | None = Field(None, description="The id of the staff member who owns a new project.")
    owner: MemberName | None = Field(None, description=D_MEMBER)


class NewOwnerSaidIn(In):
    owner: MemberName | None = Field(None, description="The name of a project's new owner.")


class FoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when nothing was said.")
    name: str = Field(description="How it is called: a task's title, a project's name, a person's full name.")
