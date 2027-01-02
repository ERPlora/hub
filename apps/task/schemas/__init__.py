"""Input schemas of the task app's operations (OpenAPI, live params, 422 per field, and the assistant's tools: every
input field carries a ``description``); what they answer is in ``outputs``, offered from here too.

Every input but a reaction's refuses a field it does not declare (a filter that does not exist is a 422). A task can be
named by its id, its number or its title; a project by its id, its code or its name; a person by
their id or their name: the assistant is used by voice («complete the task clean the store room»,
«assign it to Ana»). ``queries.reads.resolve_task``, ``queries.reads.resolve_project`` and Staff's
``resolve_member`` turn the text into the record.
"""

import datetime as dt
from typing import Annotated, Any, Literal
from uuid import UUID

from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import (
    AfterValidator,
    BeforeValidator,
    ConfigDict,
    StringConstraints,
    ValidationInfo,
    field_validator,
)

from apps.task.models import TEXT_MAX_LENGTH, TITLE_MAX_LENGTH
from base.attempt_key import AttemptIn
from base.business import business_zone
from base.reactions import Reaction
from apps.task.schemas.marks import (
    A_ASSIGNEE, A_COMMENTED_TASK, A_MEMBER, A_MEMBER_ASSIGNED, A_NEW_OWNER, A_NEW_TASKS_PROJECT, A_OWNER, A_PARENT_TASK,
    A_PROJECT, A_PROJECT_BY_NAME, A_PROJECT_MOVED_TO, A_TASK, A_TASK_BY_NAME, T_PROJECT, T_TASK,
)
from base.schemas.assistant import IN_OWN_WORDS, unless_given
from apps.task.schemas.outputs import (
    CommentOut as CommentOut,
    CommentPage as CommentPage,
    DeletedOut as DeletedOut,
    Page as Page,
    ProjectOut as ProjectOut,
    ProjectPage as ProjectPage,
    ReleasedOut as ReleasedOut,
    TaskOut as TaskOut,
    TaskPage as TaskPage,
    TaskPriority,
    TaskStatus,
)
from base.schemas.shapes import Colour

# Validation messages (English source, Spanish in locale/).
NO_TASK = _("Say which task: its id, its number or its title.")
NO_PROJECT = _("Say which project: its id, its code or its name.")
ONE_PERSON = _("Choose one person: an id, a name or yourself.")
DATE_RANGE = _("Choose a date between 1900 and 2200.")
TAG_LIMIT = _("A task takes at most 20 tags.")

#: The calendar a date may fall in (the schedule app's bounds): beyond it, date arithmetic overflows.
FIRST_YEAR, LAST_YEAR = 1900, 2200
MAX_TAGS = 20

# The columns each list sorts by, both ways ("-" first = descending); id is always the tie-break.
TASK_SORTS = (
    "number",
    "title",
    "status",
    "priority",
    "due_date",
    "completed_at",
    "created_at",
    "project_name",
    "assignee_name",
    "id",
)
PROJECT_SORTS = (
    "code",
    "name",
    "color",
    "is_active",
    "owner_name",
    "task_count",
    "open_task_count",
    "created_at",
    "id",
)


def _both_ways(keys: tuple[str, ...]):
    return Literal[tuple(f"{sign}{key}" for key in keys for sign in ("", "-"))]


TaskSort = _both_ways(TASK_SORTS)
ProjectSort = _both_ways(PROJECT_SORTS)


def _text(max_length: int, min_length: int = 0):
    return Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length),
    ]


def _blank_to_none(value: Any) -> Any:
    return None if isinstance(value, str) and not value.strip() else value


def _business_day(value: Any) -> Any:
    """A moment is the day it falls on in the business's time zone; a plain day stays as it is."""
    if isinstance(value, str) and len(value.strip()) > 10:
        try:
            value = dt.datetime.fromisoformat(value.strip())
        except ValueError:
            return value  # pydantic says «Enter a valid date.»
    if isinstance(value, dt.datetime):
        return timezone.localtime(value, business_zone()).date() if timezone.is_aware(value) else value.date()
    return value


def _in_calendar(value: dt.date) -> dt.date:
    if not FIRST_YEAR <= value.year <= LAST_YEAR:
        raise ValueError(str(DATE_RANGE))
    return value


def _unique_tags(tags: list[str]) -> list[str]:
    if len(tags) > MAX_TAGS:
        raise ValueError(str(TAG_LIMIT))
    return list(dict.fromkeys(tags))


Title = _text(TITLE_MAX_LENGTH, 1)
Description = _text(TEXT_MAX_LENGTH)
CommentText = _text(TEXT_MAX_LENGTH, 1)
Search = _text(100)
Reference = _text(255, 1)
MemberName = _text(200, 1)
Code = _text(40, 1)
ProjectName = _text(200, 1)
Tag = Annotated[_text(50, 1), Field(json_schema_extra=IN_OWN_WORDS)]
Tags = Annotated[list[Tag], AfterValidator(_unique_tags)]
Day = Annotated[dt.date, BeforeValidator(_business_day), AfterValidator(_in_calendar)]
DueDate = Annotated[Day | None, BeforeValidator(_blank_to_none)]

# Field descriptions shared by several schemas (the assistant reads them).
D_TASK_ID = "The task's id. Give it, or its number or title in `task`."
D_TASK = "The task's number (TSK-20261014-0001) or its title, or part of it, when the id is not known."
D_PROJECT_ID = "The project's id. Give it, or its code or name in `project`."
D_PROJECT = "The project's code or name, when its id is not known."
D_MEMBER_ID = "Id of the staff member (Staff app)."
D_MEMBER = "The staff member's name (first name, full name or part of it) when the id is not known."
D_TITLE = "What has to be done, in a short sentence."
D_DESCRIPTION = "Details of the task; empty for none."
D_PRIORITY = "Priority: low, medium, high or urgent."
D_DUE_DATE = "The day it is due (YYYY-MM-DD); a date and time counts as its day in the business's time zone."
D_TAGS = "Free labels of the task (at most 20, each up to 50 characters)."
D_COLOR = "Colour of the project, as #RRGGBB; empty for none."
D_SORT = "Column to sort by; a leading '-' sorts descending."
D_DAY = " (YYYY-MM-DD; a date and time counts as its day in the business's time zone)."

# Examples the OpenAPI shows: a bar's task, project and staff member.
E_TASK_ID = "0194c2a8-5b1e-7c3d-9f20-4a6b8c1d2e3f"
E_PROJECT_ID = "0194c2a0-3e7f-7a12-8b45-1c9d0e2f3a4b"
E_MEMBER_ID = "0194b8f1-7d2c-7e4a-a3b6-5f8e9d0c1b2a"
E_TASK = ["TSK-20270104-0003", "change the gas bottle"]
E_PROJECT = ["REFIT", "Summer refit"]
E_MEMBER = ["Ana López", "Ana"]


def _named(value: str | None, info: ValidationInfo, id_field: str, message) -> str | None:
    """The text reference is required when the id is not given (and the id itself is valid)."""
    if value is None and id_field in info.data and info.data[id_field] is None:
        raise ValueError(str(message))
    return value


def _said_by(text_field: str, id_field: str, message):
    """The validator of ``text_field`` in a schema that names a record by ``id_field`` or by that text."""
    return field_validator(text_field)(lambda value, info: _named(value, info, id_field, message))


class In(Schema):
    """Every input refuses a field it does not declare (a filter or a field that does not exist)."""

    model_config = ConfigDict(extra="forbid")


# Pages: every list is paginated, limit ≤ 100.


class PageIn(In):
    limit: int = Field(50, ge=1, le=100, description="How many rows to return (1 to 100).", examples=[20])
    offset: int = Field(0, ge=0, description="How many rows to skip, for the next pages.", examples=[20])


# References


class TaskRefIn(In):
    id: UUID | None = Field(None, title=T_TASK, description=D_TASK_ID, json_schema_extra=A_TASK, examples=[E_TASK_ID])
    task: Reference | None = Field(
        None,
        validate_default=True,
        description=D_TASK,
        json_schema_extra=unless_given(A_TASK_BY_NAME, "id"),
        examples=E_TASK,
    )

    _task_named = _said_by("task", "id", NO_TASK)


class ProjectRefIn(In):
    id: UUID | None = Field(
        None, title=T_PROJECT, description=D_PROJECT_ID, json_schema_extra=A_PROJECT, examples=[E_PROJECT_ID]
    )
    project: Reference | None = Field(
        None,
        validate_default=True,
        description=D_PROJECT,
        json_schema_extra=unless_given(A_PROJECT_BY_NAME, "id"),
        examples=E_PROJECT,
    )

    _project_named = _said_by("project", "id", NO_PROJECT)


class MemberReleaseIn(Reaction):
    """The payload of ``staff.member.terminated``."""

    id: UUID = Field(description="The staff member who left.")


# Tasks


class TaskListIn(PageIn):
    search: Search | None = Field(
        None,
        description="Text to look for in the number, title, description, assignee, project or tags.",
        examples=["gas bottle"],
    )
    number: Search | None = Field(None, description="Keep the tasks whose number contains this.", examples=["20270104"])
    title: Search | None = Field(None, description="Keep the tasks whose title contains this.", examples=["clean"])
    status: TaskStatus | None = Field(
        None,
        description="Keep the tasks in this status: todo, in_progress, blocked, done or cancelled.",
        examples=["in_progress"],
    )
    priority: TaskPriority | None = Field(None, description="Keep the tasks of this priority.", examples=["urgent"])
    open: bool | None = Field(
        None,
        description="true: only open tasks (to do, in progress, blocked); false: only done or cancelled.",
        examples=[True],
    )
    overdue: bool | None = Field(
        None, description="true: only open tasks whose due date has passed (the business's today).", examples=[True]
    )
    project_id: UUID | None = Field(
        None, description="Keep the tasks of this project (by id).", examples=[E_PROJECT_ID]
    )
    project: Reference | None = Field(
        None, description="Keep the tasks of this project, by its code or its name.", examples=E_PROJECT
    )
    assigned_to_id: UUID | None = Field(
        None, description="Keep the tasks assigned to this staff member (by id).", examples=[E_MEMBER_ID]
    )
    assignee: Search | None = Field(
        None, description="Keep the tasks whose assignee's name contains this (Ana, Ana López).", examples=["Ana"]
    )
    unassigned: bool | None = Field(None, description="true: only the tasks nobody is assigned to.", examples=[True])
    parent_id: UUID | None = Field(None, description="Keep the subtasks of this task (by id).", examples=[E_TASK_ID])
    top_level: bool | None = Field(None, description="true: only tasks that are not a subtask.", examples=[True])
    tag: Tag | None = Field(None, description="Keep the tasks with this tag.", examples=["kitchen"])
    due_from: Day | None = Field(
        None, description="Keep the tasks due on or after this day" + D_DAY, examples=["2027-01-04"]
    )
    due_to: Day | None = Field(
        None, description="Keep the tasks due on or before this day" + D_DAY, examples=["2027-01-10"]
    )
    completed_from: Day | None = Field(
        None, description="Keep the tasks completed on or after this day" + D_DAY, examples=["2026-12-01"]
    )
    completed_to: Day | None = Field(
        None, description="Keep the tasks completed on or before this day" + D_DAY, examples=["2026-12-31"]
    )
    created_from: Day | None = Field(
        None, description="Keep the tasks created on or after this day" + D_DAY, examples=["2026-12-01"]
    )
    created_to: Day | None = Field(
        None, description="Keep the tasks created on or before this day" + D_DAY, examples=["2026-12-31"]
    )
    sort: TaskSort = Field("-created_at", description=D_SORT, examples=["due_date", "-priority"])


class TaskMineIn(PageIn):
    search: Search | None = Field(
        None, description="Text to look for in the number, the title or the tags.", examples=["gas bottle"]
    )
    due_within_days: int | None = Field(
        None,
        ge=0,
        le=366,
        description="Only the tasks due within this many days from today (undated ones are left out).",
        examples=[7],
    )


class SubtaskListIn(PageIn, TaskRefIn):
    """The subtasks of the task named by ``id`` or ``task``."""


class TaskIn(AttemptIn, In):
    title: Title = Field(description=D_TITLE, examples=["Clean the store room"])
    description: Description = Field(
        "", description=D_DESCRIPTION, examples=["Take out the empty crates and sweep behind the shelves."]
    )
    priority: TaskPriority = Field("medium", description=D_PRIORITY, examples=["high"])
    due_date: DueDate = Field(None, description=D_DUE_DATE, examples=["2027-01-08"])
    project_id: UUID | None = Field(
        None, description=D_PROJECT_ID, json_schema_extra=A_PROJECT, examples=[E_PROJECT_ID]
    )
    project: Reference | None = Field(
        None, description=D_PROJECT, json_schema_extra=A_NEW_TASKS_PROJECT, examples=E_PROJECT
    )
    parent_id: UUID | None = Field(
        None,
        description="Id of the task this one is a subtask of. Give it, or its number or title in `parent`.",
        json_schema_extra=A_TASK,
        examples=[E_TASK_ID],
    )
    parent: Reference | None = Field(
        None,
        description="Number or title of the task this one is a subtask of, when its id is not known.",
        json_schema_extra=A_PARENT_TASK,
        examples=E_TASK,
    )
    assigned_to_id: UUID | None = Field(
        None, description="Id of the staff member who will do it.", json_schema_extra=A_MEMBER, examples=[E_MEMBER_ID]
    )
    assignee: MemberName | None = Field(
        None,
        title=gettext_noop("Assigned to"),
        description="Name of the staff member who will do it, when the id is not known.",
        json_schema_extra=A_ASSIGNEE,
        examples=E_MEMBER,
    )
    tags: Tags = Field(default_factory=list, description=D_TAGS, examples=[["store room", "weekly"]])


class TaskPatchIn(TaskRefIn):
    """Only the fields sent are changed. ``null`` clears ``due_date`` and ``project_id``."""

    title: Title | None = Field(None, description=D_TITLE, examples=["Change the gas bottle and check the tap"])
    description: Description | None = Field(
        None, description=D_DESCRIPTION, examples=["The spare bottle is behind the bar."]
    )
    priority: TaskPriority | None = Field(None, description=D_PRIORITY, examples=["urgent"])
    due_date: DueDate = Field(None, description=D_DUE_DATE + " Send null to clear it.", examples=["2027-01-08", None])
    project_id: UUID | None = Field(
        None,
        description=D_PROJECT_ID + " Send null to take it out.",
        json_schema_extra=unless_given(A_PROJECT, "project"),
        examples=[E_PROJECT_ID, None],
    )
    project: Reference | None = Field(
        None, description=D_PROJECT, json_schema_extra=A_PROJECT_MOVED_TO, examples=E_PROJECT
    )
    tags: Tags | None = Field(None, description=D_TAGS + " Replaces the list.", examples=[["bar", "gas"]])


class SetStatusIn(TaskRefIn):
    status: TaskStatus = Field(
        description="The new status: todo, in_progress, blocked, done or cancelled.", examples=["in_progress"]
    )


class AssignIn(TaskRefIn):
    """One person (by id, by name or the caller); nobody unassigns the task."""

    member_id: UUID | None = Field(
        None,
        title=gettext_noop("Assigned to"),
        description=D_MEMBER_ID,
        json_schema_extra=A_MEMBER,
        examples=[E_MEMBER_ID],
    )
    member: MemberName | None = Field(
        None,
        title=gettext_noop("Assigned to"),
        description=D_MEMBER,
        json_schema_extra=A_MEMBER_ASSIGNED,
        examples=E_MEMBER,
    )
    to_me: bool = Field(
        False,
        title=gettext_noop("Assign to me"),
        description="true: assign it to the caller's own staff record.",
        examples=[True],
    )

    @field_validator("member")
    @classmethod
    def _one_by_name(cls, value: str | None, info: ValidationInfo) -> str | None:
        if value is not None and info.data.get("member_id") is not None:
            raise ValueError(str(ONE_PERSON))
        return value

    @field_validator("to_me")
    @classmethod
    def _one_or_me(cls, value: bool, info: ValidationInfo) -> bool:
        if value and (info.data.get("member_id") is not None or info.data.get("member") is not None):
            raise ValueError(str(ONE_PERSON))
        return value


# Comments


class CommentListIn(PageIn):
    task_id: UUID | None = Field(None, description=D_TASK_ID, examples=[E_TASK_ID])
    task: Reference | None = Field(None, validate_default=True, description=D_TASK, examples=E_TASK)

    _task_named = _said_by("task", "task_id", NO_TASK)


class CommentIn(AttemptIn, In):
    task_id: UUID | None = Field(None, description=D_TASK_ID, json_schema_extra=A_TASK, examples=[E_TASK_ID])
    task: Reference | None = Field(
        None, validate_default=True, description=D_TASK, json_schema_extra=A_COMMENTED_TASK, examples=E_TASK
    )
    text: CommentText = Field(
        description="The comment (up to 5000 characters).", examples=["The technician comes on Monday at 10:00."]
    )

    _task_named = _said_by("task", "task_id", NO_TASK)


# Projects


class ProjectListIn(PageIn):
    search: Search | None = Field(None, description="Text to look for in the code or the name.", examples=["refit"])
    code: Search | None = Field(None, description="Keep the projects whose code contains this.", examples=["REF"])
    name: Search | None = Field(None, description="Keep the projects whose name contains this.", examples=["opening"])
    color: Search | None = Field(
        None, description="Keep the projects whose colour (#RRGGBB) contains this.", examples=["#F97316"]
    )
    is_active: bool | None = Field(
        None, description="true: only the active projects; false: only the inactive ones.", examples=[True]
    )
    owner_id: UUID | None = Field(
        None, description="Keep the projects of this owner (staff member id).", examples=[E_MEMBER_ID]
    )
    sort: ProjectSort = Field("-created_at", description=D_SORT, examples=["name", "-open_task_count"])


class ProjectIn(In):
    code: Code = Field(description="Short code of the project, unique in the business (q3-audit).", examples=["REFIT"])
    name: ProjectName = Field(description="Name of the project.", examples=["Summer refit"])
    color: Colour = Field("", description=D_COLOR, examples=["#F97316"])
    owner_id: UUID | None = Field(
        None,
        description="Id of the staff member who owns the project.",
        json_schema_extra=A_MEMBER,
        examples=[E_MEMBER_ID],
    )
    owner: MemberName | None = Field(
        None,
        description="Name of the staff member who owns the project, when the id is not known.",
        json_schema_extra=A_OWNER,
        examples=E_MEMBER,
    )


class ProjectPatchIn(ProjectRefIn):
    """Only the fields sent are changed; the code never changes (it is the project's key)."""

    name: ProjectName | None = Field(None, description="New name.", examples=["Summer terrace refit"])
    color: Colour | None = Field(None, description=D_COLOR, examples=["#16A34A"])
    is_active: bool | None = Field(
        None, description="false takes the project out of use (its tasks stay); true brings it back.", examples=[False]
    )
    owner_id: UUID | None = Field(
        None,
        description="Id of the staff member who owns the project. Send null to clear it.",
        json_schema_extra=unless_given(A_MEMBER, "owner"),
        examples=[E_MEMBER_ID, None],
    )
    owner: MemberName | None = Field(
        None,
        description="Name of the owner, when the id is not known.",
        json_schema_extra=A_NEW_OWNER,
        examples=E_MEMBER,
    )
