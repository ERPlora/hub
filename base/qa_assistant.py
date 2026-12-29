"""What the assistant does in each flow done on a screen, for the QA that asks for it by talking (``qa/README.md``).

The manuals already say which operations a flow uses (the «Flujos» column of their services tables) and the registry
which of those are tools of the assistant: the answer is worked out from both, and nothing here lists a flow.
"""

import re
from collections.abc import Iterator, Mapping, Sequence
from dataclasses import dataclass
from enum import StrEnum
from pathlib import Path

from django.apps import apps
from live.operations import Operation

from base import workbook_help
from base.assistant.tools import is_tool
from base.qa_coverage import WorkbookFlow
from base.workbook_operations import cited_operations

#: How a source WORKBOOK, written in Spanish, names the assistant.
ASSISTANT = re.compile(r"\basistente\b", re.IGNORECASE)
#: No screen either: what a flow done through the assistant or the API names beside it.
API = "api"
#: The operations the assistant's own panel runs (a turn, its allowance, a report): no tools, and they do back its flows.
PANEL = "base.assistant."

_PLACE = re.compile(r"[,;]|\s[yo]\s")


class Group(StrEnum):
    CAN = "can"
    ASSISTANT_ONLY = "assistant only"
    CANNOT = "cannot"


EXPECTED = {
    Group.CAN: "does it; check it on the screen or in the data",
    Group.ASSISTANT_ONLY: "does it, and there is no other way; check it on the screen or in the data",
    Group.CANNOT: "says it does not do it and which screen does: {screen}",
}


@dataclass(frozen=True)
class Asked:
    """A flow asked for by talking; its group is ``None`` while none of its operations is known and it does not say it
    uses none, and it contradicts itself when it names the assistant and no tool backs it or when it says it uses no
    operation and one is cited."""

    flow: WorkbookFlow
    operations: tuple[Operation, ...]
    group: Group | None
    contradicts: bool

    @property
    def expected(self) -> str:
        return EXPECTED[self.group].format(screen=self.flow.screen) if self.group else ""


@dataclass(frozen=True)
class Report:
    flows: tuple[Asked, ...]
    uncited_tools: tuple[str, ...]
    broken_citations: tuple[str, ...]


def report(root: Path, flows: Mapping[str, WorkbookFlow], operations: Mapping[str, Operation]) -> Report:
    """Each of ``flows`` done on a screen, as asked for by talking, the tools of ``operations`` no flow cites, and what is
    cited and does not exist."""
    cited = cited_operations(root)
    answers = tuple(
        asked(flow, [operations[name] for name in cited.get(flow.id, ()) if name in operations])
        for flow in flows.values()
        if flow.walkable
    )
    used = {name for flow_id in flows for name in cited.get(flow_id, ())}
    uncited = sorted(name for name, op in operations.items() if is_tool(op) and name not in used)
    return Report(answers, tuple(uncited), tuple(_broken_citations(cited, flows, operations)))


def _broken_citations(
    cited: Mapping[str, tuple[str, ...]], flows: Mapping[str, WorkbookFlow], operations: Mapping[str, Operation]
) -> Iterator[str]:
    """The flows cited that no manual has, and what a done flow cites that is neither an operation nor a model the app
    reads: the manual of an app that is not done yet names the operations it will have."""
    for flow_id, names in cited.items():
        if flow_id not in flows:
            yield f"{flow_id} is in no WORKBOOK"
        elif flows[flow_id].done:
            missing = (name for name in names if name not in operations and not _is_model(name))
            yield from (f"{flow_id} cites {name}, which does not exist" for name in missing)


def _is_model(name: str) -> bool:
    """Whether ``name`` is a model as written, ``inventory.Product``: Django also finds it in lower case, which is how an
    operation that lost its action reads."""
    try:
        return apps.get_model(name)._meta.label == name
    except (LookupError, ValueError):
        return False


def asked(flow: WorkbookFlow, operations: Sequence[Operation]) -> Asked:
    return Asked(flow, tuple(operations), _group(flow, operations), _contradicts(flow, operations))


def _group(flow: WorkbookFlow, operations: Sequence[Operation]) -> Group | None:
    if _only_the_assistant(flow.screen):
        return Group.ASSISTANT_ONLY
    if not operations:
        return Group.CANNOT if flow.no_operations else None
    writes = [op for op in operations if op.kind == "command"]
    can = any(map(is_tool, writes)) if writes else all(map(is_tool, operations))
    return Group.CAN if can else Group.CANNOT


def _only_the_assistant(screen: str) -> bool:
    """Whether the assistant is the only place ``screen`` names, what goes in parentheses left out."""
    named = (place.strip() for place in _PLACE.split(workbook_help.without_parentheses(screen)))
    places = [place for place in named if place and place.casefold() != API]
    return bool(places) and all(map(ASSISTANT.search, places))


def _contradicts(flow: WorkbookFlow, operations: Sequence[Operation]) -> bool:
    """Whether ``flow`` says it uses no operation and has some, or names the assistant with no tool behind it; as its
    screen, only against operations that are not its panel's: the panel is also where its own flows are done."""
    if flow.no_operations and operations:
        return True
    if any(map(is_tool, operations)):
        return False
    of_another_screen = bool(operations) and not any(op.name.startswith(PANEL) for op in operations)
    return bool(ASSISTANT.search(flow.actor) or (of_another_screen and ASSISTANT.search(flow.screen)))
