"""The tasks of the WORKBOOKs each operation takes part in, for the API's documentation (``x-workbook``) and the
catalogue of operations: each flow that is done and uses it, by its id and its English title.

A flow uses the operations its services tables cite in their «Flujos» column (``base.workbook_operations``) and those its
«Operaciones» key names.
"""

from collections.abc import Iterator
from dataclasses import asdict, dataclass
from functools import cache
from pathlib import Path

from django.conf import settings
from django.utils import translation

from base import qa_coverage, workbook_help, workbook_operations

#: The language of the titles: that of the API's documentation and of the catalogue.
LANGUAGE = "en"


@dataclass(frozen=True)
class Task:
    id: str
    title: str


@dataclass(frozen=True)
class _Flow:
    task: Task
    done: bool
    operations: tuple[str, ...]


def tasks_of(name: str) -> list[dict[str, str]]:
    """The tasks the operation ``name`` takes part in, ``{"id", "title"}`` in the WORKBOOKs' order; none when no task
    uses it."""
    return [asdict(task) for task in _tasks(Path(settings.BASE_DIR)).get(name, ())]


def operations_of(flow_id: str) -> tuple[str, ...]:
    """The names of the operations the task ``flow_id`` uses, in the order they are written; none when it cites none."""
    return operations_cited(Path(settings.BASE_DIR)).get(flow_id, ())


@cache
def _tasks(root: Path) -> dict[str, tuple[Task, ...]]:
    return tasks_by_operation(root)


def tasks_by_operation(root: Path) -> dict[str, tuple[Task, ...]]:
    """The tasks each operation the WORKBOOKs under ``root`` cite takes part in."""
    used: dict[str, dict[Task, None]] = {}
    for flow in _flows(root):
        for name in flow.operations if flow.done else ():
            used.setdefault(name, {})[flow.task] = None
    return {name: tuple(tasks) for name, tasks in used.items()}


def operations_cited(root: Path) -> dict[str, tuple[str, ...]]:
    """What each flow of the WORKBOOKs under ``root``, done or not, cites as its operations, by its id."""
    return {flow.task.id: flow.operations for flow in _flows(root)}


@cache
def _flows(root: Path) -> tuple[_Flow, ...]:
    # The WORKBOOKs only change with a new image, and reading them all takes a couple of seconds.
    return tuple(_read(root))


def _read(root: Path) -> Iterator[_Flow]:
    tables = workbook_operations.cited_operations(root)
    for path in qa_coverage.workbooks(root):
        language, markdown = workbook_help.workbook(path.parent, LANGUAGE)
        with translation.override(language):
            vocabulary = workbook_help.words()
        for flow_id, title, fields in workbook_help.flow_fields(markdown, vocabulary):
            status = " ".join(" ".join(fields.get("status", [])).split())
            keyed = workbook_operations.operation_names(" ".join(fields.get("operations", [])))
            operations = tuple(dict.fromkeys((*tables.get(flow_id, ()), *keyed)))
            yield _Flow(Task(flow_id, title), workbook_help.is_done(status, vocabulary), operations)
