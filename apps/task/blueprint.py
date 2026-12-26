"""What of Tasks travels in an export of the business (BASE-F35), read with Tasks' own lists and written with its own
creates: the active projects, by their code, and the open tasks (to do, in progress, blocked), each with its project by
code, the task it is a subtask of by title (and, between namesakes, its project), its priority, due date, tags and
status. A task is named by its title and, between namesakes, its project and the task it hangs from. Done or cancelled
tasks, comments and who a task or a project is assigned to never travel."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext

from base.blueprint.calls import Dataset, Identity, Loaded, attempt, by_name, count_of, create_each, given, identity, ids_of
from base.blueprint.calls import pages, pointed, remover, rows_of, text_of

PROJECT_FIELDS = ("code", "name", "color")
TASK_FIELDS = ("title", "description", "priority", "due_date", "project", "parent", "tags")
OPEN = {"open": True}


def _task_rows(ctx: OperationContext) -> list[dict]:
    codes = {row.id: row.code for row in pages(ctx, "task.project.list")}
    return [
        {
            "title": row.title,
            "description": row.description,
            "priority": row.priority,
            "due_date": row.due_date.isoformat() if row.due_date else None,
            "project": codes.get(row.project_id) or "",
            "parent": row.parent_title or "",
            "tags": row.tags,
            "status": row.status,
        }
        for row in pages(ctx, "task.task.list", **OPEN, sort="created_at")
    ]


def _task_key(project: str, parent: str, title: str) -> Identity:
    """A task as its screen tells it apart: its title, then its project and the task it hangs from (each tax return
    has its own «Ask for the papers»)."""
    return identity(title, project, parent)


def _task_load(ctx: OperationContext, rows: list[dict], loaded: Loaded) -> None:
    codes = {row.id: row.code for row in pages(ctx, "task.project.list")}
    tasks = list(pages(ctx, "task.task.list", **OPEN))
    existing = [_task_key(codes.get(row.project_id) or "", row.parent_title or "", row.title) for row in tasks]
    # The task a subtask hangs from, by its title and, between namesakes, its project: the ones made here too.
    parents = [(row.id, identity(row.title, codes.get(row.project_id) or "")) for row in tasks]

    def made(row: dict, pk: str) -> None:
        parents.append((pk, identity(text_of(row, "title"), text_of(row, "project"))))
        if text_of(row, "status") not in ("", "todo"):
            attempt(ctx, loaded, text_of(row, "title"), "task.task.set_status", id=pk, status=text_of(row, "status"))

    # A task before its subtasks: the ones without a parent first.
    create_each(ctx, sorted(rows, key=lambda row: bool(text_of(row, "parent"))), loaded, name="task.task.create",
                key=lambda row: _task_key(text_of(row, "project"), text_of(row, "parent"), text_of(row, "title")),
                existing=existing, label=lambda row: text_of(row, "title"), after=made,
                build=lambda row: pointed(given(row, TASK_FIELDS), "parent", parents, text_of(row, "project")))


DATASETS = [
    Dataset(
        key="task.project",
        label=_("Projects"),
        rows=rows_of("task.project.list", PROJECT_FIELDS, is_active=True, sort="code"),
        ids=ids_of("task.project.list", is_active=True),
        count=count_of("task.project.list", is_active=True),
        load=by_name("task.project.list", "task.project.create", PROJECT_FIELDS, named="code"),
        remove=remover("task.project.delete"),
        models=("Project",),
    ),
    Dataset(
        key="task.task",
        label=_("Open tasks"),
        rows=_task_rows,
        ids=ids_of("task.task.list", **OPEN),
        count=count_of("task.task.list", **OPEN),
        load=_task_load,
        remove=remover("task.task.delete"),
        models=("Task",),
    ),
]
