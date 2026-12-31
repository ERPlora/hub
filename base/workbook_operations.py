"""The operations each flow of the WORKBOOKs uses, as the «Flujos» column of their services tables says: the one link
between a task of a manual and what does it, for the QA (``base.qa_assistant``) and the help the assistant reads
(``base.help.get``).
"""

import re
from collections.abc import Iterator, Sequence
from pathlib import Path

from django.conf import settings

from base import qa_coverage

#: How a source WORKBOOK, written in Spanish, heads its services tables.
FLOWS_COLUMN = "Flujos"
SERVICE_COLUMNS = ("Servicio", "Servicios", "Operación")

_CELL = re.compile(r"(?<!\\)\|")
_NAME = re.compile(r"`([^`]+)`")
_FLOWS = re.compile(r"(?:\b(?!F\d)([A-Z][A-Z0-9_]*)-)?\bF(\d+)(?:[-–]F(\d+))?")
#: What the repository's WORKBOOKs say, by their root: they only change with a new image, so they are read once per
#: process; with DEBUG, on every call.
_READ: dict[Path, dict[str, tuple[str, ...]]] = {}


def operations_of(flow_id: str) -> tuple[str, ...]:
    """The names of the operations the flow ``flow_id`` uses, none when no table names it."""
    root = Path(settings.BASE_DIR)
    if root not in _READ or settings.DEBUG:
        _READ[root] = cited_operations(root)
    return _READ[root].get(flow_id, ())


def cited_operations(root: Path) -> dict[str, tuple[str, ...]]:
    """The names of the operations each flow uses, by its id, as the services tables of the WORKBOOKs under ``root``
    say: the rows that name the flow, in the order they are written."""
    cited: dict[str, dict[str, None]] = {}
    for path in qa_coverage.workbooks(root):
        for flows, services in _service_rows(path.read_text(encoding="utf-8").splitlines()):
            names = dict.fromkeys(_operation_names(services))
            for flow_id in _flow_ids(flows, path.parent.name.upper()):
                cited.setdefault(flow_id, {}).update(names)
    return {flow_id: tuple(names) for flow_id, names in cited.items()}


def _service_rows(lines: Sequence[str]) -> Iterator[tuple[str, str]]:
    """The flows cell and the services cell of each row of the tables that have both columns."""
    header: list[str] | None = None
    for line in lines:
        if not line.startswith("|"):
            header = None
            continue
        cells = [cell.strip() for cell in _CELL.split(line.strip())]
        if header is None:
            header = cells
            continue
        row = dict(zip(header, cells, strict=False))
        services = next((row[column] for column in SERVICE_COLUMNS if column in row), None)
        if services is not None and FLOWS_COLUMN in row:
            yield row[FLOWS_COLUMN], services


def _operation_names(services: str) -> Iterator[str]:
    """The names in backticks of a services cell; one written short, «`.update`», is of the entity of the one before, and
    one with capitals is a model (`tax.TaxCategory`), not an operation."""
    entity = ""
    for written in _NAME.findall(services):
        name = entity + written if written.startswith(".") else written
        entity = name.rpartition(".")[0]
        if name.islower():
            yield name


def _flow_ids(flows: str, prefix: str) -> Iterator[str]:
    """The ids a flows cell names: «F01» is of the WORKBOOK's app and «F14–F17», every flow from one to the other."""
    for app, first, last in _FLOWS.findall(flows):
        for number in range(int(first), int(last or first) + 1):
            yield f"{app or prefix}-F{number:02d}"
