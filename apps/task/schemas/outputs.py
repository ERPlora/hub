"""What the task app's operations answer: a task, a comment or a project as a row, pages of them, and what a deletion
or a release leaves. Moments go out as ISO 8601 in UTC; a task's due date is a day of the business's calendar."""

import datetime as dt
from typing import Generic, Literal, TypeVar
from uuid import UUID

from ninja import Field, Schema

from apps.task.models import Task

T = TypeVar("T")

TaskStatus = Literal[*Task.Status.values]
TaskPriority = Literal[*Task.Priority.values]

D_STATUS = (
    "todo: not started; in_progress: someone is on it; blocked: waiting on something; done: finished (completed_at "
    "says when); cancelled: it will not be done. Done and cancelled are the closed ones."
)
D_MOMENT = " (ISO 8601 date and time, in UTC)."
D_UNSEEN_PARENT = "; null for a top-level task or when the caller does not see the parent."


class Page(Schema, Generic[T]):
    rows: list[T] = Field(description="The rows of this page, in the list's order.")
    total: int = Field(description="Rows that match, over all pages.")
    limit: int = Field(description="How many rows a page holds, as asked.")
    offset: int = Field(description="How many rows were skipped before this page, as asked.")


class TaskOut(Schema):
    id: UUID = Field(description="The task's id.")
    number: str = Field(
        description="The task's number, unique in the business: TSK-, the day it was created (YYYYMMDD, the "
        "business's calendar) and its order on that day (TSK-20270104-0003)."
    )
    title: str = Field(description="What has to be done, in a short sentence.")
    description: str = Field(description="Details of the task; empty when it has none.")
    status: TaskStatus = Field(description=D_STATUS)
    priority: TaskPriority = Field(description="Priority: low, medium, high or urgent.")
    project_id: UUID | None = Field(description="Id of the project the task belongs to; null when it has none.")
    project_name: str | None = Field(description="Name of that project; null when the task has none.")
    project_color: str | None = Field(
        description="Colour of that project, as #RRGGBB or empty when it has none; null when the task has no project."
    )
    parent_id: UUID | None = Field(description="Id of the task this one is a subtask of; null for a top-level task.")
    parent_number: str | None = Field(description="Number of the parent task" + D_UNSEEN_PARENT)
    parent_title: str | None = Field(description="Title of the parent task" + D_UNSEEN_PARENT)
    assigned_to_id: UUID | None = Field(
        description="Id of the staff member (Staff app) who will do it; null when nobody is assigned."
    )
    assignee_name: str | None = Field(
        description="Full name of that staff member (Ana López); null when nobody is assigned."
    )
    created_by_id: UUID | None = Field(
        description="Id of the business's user who created the task; null when it is not known."
    )
    created_by_name: str | None = Field(
        description="Name of the person who created the task, as the Hub shows people; null when it is not known."
    )
    due_date: dt.date | None = Field(
        description="The day it is due (YYYY-MM-DD, the business's calendar); null for none."
    )
    completed_at: dt.datetime | None = Field(
        description="When it was marked done (ISO 8601 date and time, in UTC); null unless the status is done."
    )
    tags: list[str] = Field(description="Free labels of the task, in the order they were given.")
    subtask_count: int = Field(description="How many of its subtasks the caller sees.")
    comment_count: int = Field(description="How many comments its thread has.")
    created_at: dt.datetime = Field(description="When it was created" + D_MOMENT)
    updated_at: dt.datetime = Field(description="When it last changed" + D_MOMENT)
    can_change: bool = Field(description="Whether the caller may change this task.")


TaskPage = Page[TaskOut]


class CommentOut(Schema):
    id: UUID = Field(description="The comment's id.")
    task_id: UUID = Field(description="Id of the task the comment is on.")
    text: str = Field(description="What the comment says.")
    author_id: UUID | None = Field(description="Id of the business's user who wrote it; null when it is not known.")
    author_name: str | None = Field(
        description="Name of the person who wrote it, as the Hub shows people; null when it is not known."
    )
    created_at: dt.datetime = Field(description="When it was written" + D_MOMENT)


CommentPage = Page[CommentOut]


class ProjectOut(Schema):
    id: UUID = Field(description="The project's id.")
    code: str = Field(
        description="Short code of the project, unique in the business whatever its case; it never changes."
    )
    name: str = Field(description="Name of the project.")
    color: str = Field(description="Colour of the project, as #RRGGBB; empty for none.")
    is_active: bool = Field(description="false: taken out of use (its tasks stay); true: in use.")
    owner_id: UUID | None = Field(description="Id of the staff member (Staff app) who owns it; null for none.")
    owner_name: str | None = Field(description="Full name of the owner; null for none.")
    task_count: int = Field(description="How many of its tasks the caller sees.")
    open_task_count: int = Field(description="How many of those are open: to do, in progress or blocked.")
    created_at: dt.datetime = Field(description="When it was created" + D_MOMENT)
    updated_at: dt.datetime = Field(description="When it last changed" + D_MOMENT)


ProjectPage = Page[ProjectOut]


class DeletedOut(Schema):
    id: UUID = Field(description="Id of the task or the project that was deleted.")


class ReleasedOut(Schema):
    released: int = Field(description="How many open tasks were left unassigned.")
