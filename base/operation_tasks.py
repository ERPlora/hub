"""The tasks the WORKBOOKs say each app does, for the catalogue of operations (``base.operations_catalog``): each flow
that is done, by its id and its English title, with the operations it uses in the order they are cited.

Its steps are not here: ``base.help.get`` gives them by the task's id when the task is done on a screen of its app.
"""

from dataclasses import dataclass
from pathlib import Path

from django.conf import settings
from django.utils import translation
from live.meta import LiveAppConfig, all_live_app_configs
from live.operations import registry

from base import catalog, workbook_help, workbook_operations
from base.queries import app_help

#: The language of the catalogue: the model reads it and answers in the person's.
LANGUAGE = "en"


class UnknownOperationError(Exception):
    """A WORKBOOK cites an operation that does not exist."""


@dataclass(frozen=True)
class Task:
    id: str
    title: str
    operations: tuple[str, ...]
    #: Whether ``base.help.get`` gives its steps.
    steps: bool


def tasks_by_app() -> dict[str, tuple[Task, ...]]:
    """The tasks of each app with a WORKBOOK, in the order it writes them."""
    cited = _operations_cited(Path(settings.BASE_DIR))
    unknown = [f"{flow_id} cites {name}" for flow_id, names in cited.items() for name in names if name not in registry]
    if unknown:
        raise UnknownOperationError(f"No such operation: {'; '.join(unknown)}.")
    return {
        config.label: _tasks_of(config, cited)
        for config in all_live_app_configs()
        if (Path(config.path) / catalog.workbooks.WORKBOOK).is_file()
    }


def _operations_cited(root: Path) -> dict[str, tuple[str, ...]]:
    """What each flow cites, without the models a table names beside the operations (`tax.TaxCategory`)."""
    cited = workbook_operations.cited_operations(root)
    return {flow_id: tuple(name for name in names if name.islower()) for flow_id, names in cited.items()}


def _tasks_of(config: LiveAppConfig, cited: dict[str, tuple[str, ...]]) -> tuple[Task, ...]:
    language, markdown = workbook_help.workbook(Path(config.path), LANGUAGE)
    with translation.override(language):
        vocabulary = workbook_help.words()
    explained = {flow.id for flow in app_help.help_of(config, LANGUAGE)[1].flows} if config.help is not None else set()
    return tuple(
        Task(flow_id, title, cited[flow_id], flow_id in explained)
        for flow_id, title, fields in workbook_help.flow_fields(markdown, vocabulary)
        if cited.get(flow_id) and workbook_help.is_done(" ".join(" ".join(fields.get("status", [])).split()), vocabulary)
    )
