"""Every action a tool's answer names by its operation reaches the model with the words its screens give it.

The model never sees an answer's schema and repeats an operation's name as it reads it: asked for an automation that
creates a task, it said it «needs the permission to create tasks (`task.task.create`)», where the automation's
Permissions tab says «Create a task». A datum of an answer that holds an operation's name carries the mark of the read
that names it (``refers``), and the answer tells the model, under ``screen_names``, that name in the person's language;
or its own object says it beside it (``label``, ``operation_label``).
"""

from typing import Annotated

from live import assistant as shared
from live.operations import Operation, get
from ninja import Field, Schema

from base.tests.test_assistant_card_values_amounts import tools
from base.tests.test_assistant_record_names import branches, schema_data

#: What a tool's answer hands the model to call another read by its name, which no screen shows: a file's read.
CALLED_BY_NAME = {
    "base.file.list": ["files.read.operation"],
    "expense.folder.list": ["files.read.operation"],
}


def texts_of(schema: dict) -> set[tuple[str, str, bool]]:
    """Each text or list of texts of ``schema`` at any depth: its path (a list's items under the list's), its name and
    whether a mark names its record (``refers``), its own or its items'."""
    defs = schema.get("$defs", {})
    found: set[tuple[str, str, bool]] = set()
    for path, name, prop in schema_data(schema):
        kinds = [prop, *(shared.resolved(one, defs) for one in branches(prop))]
        if any(kind.get("type") == "string" for kind in kinds):
            found.add((path, name, any(shared.refers_of(kind) for kind in kinds)))
    return found


def holds_an_action(name: str) -> bool:
    """Whether the datum ``name`` holds the name of an operation: an action, a read or a permission an automation asks."""
    return any(name == word or name.endswith(f"_{word}") for word in ("operation", "operations", "grants"))


def unnamed_actions(operations: list[Operation]) -> dict[str, list[str]]:
    """The data of ``operations``' answers that hold an operation's name the model hears by no words: no mark names it,
    and no ``label`` nor ``<its name>_label`` beside it in its own object says it, by tool: the path of each."""
    found: dict[str, list[str]] = {}
    for op in operations:
        data = texts_of(shared.output_schema(op))
        paths = {path for path, _name, _by in data}
        unnamed = sorted(
            path
            for path, name, marked in data
            if holds_an_action(name) and not marked and not {_beside(path, "label"), _beside(path, f"{name}_label")} & paths
        )
        if unnamed:
            found[op.name] = unnamed
    return found


def _beside(path: str, name: str) -> str:
    parent = path.rpartition(".")[0]
    return f"{parent}.{name}" if parent else name


class _StepOut(Schema):
    operation: str
    label: str


class _AutomationOut(Schema):
    grants: list[str]
    missing_grants: list[Annotated[str, Field(json_schema_extra={shared.REFERS: {"read": "flow.operation.get", "by": "operation"}})]]
    last_operation: str = Field(json_schema_extra={shared.REFERS: {"read": "flow.operation.get", "by": "operation"}})
    first_operation: str
    first_operation_label: str
    steps: list[_StepOut]
    next_operations: list[str]
    operations: list[_StepOut]


def test_the_class_finds_each_action_its_answer_does_not_name_and_nothing_else():
    automation = Operation(
        name="demo.automation.detail",
        kind="query",
        permission="demo.view",
        input=Schema,
        output=_AutomationOut,
        expose_api=False,
        ai={"description": "An automation."},
        fn=lambda ctx, data: {},
    )
    assert unnamed_actions([automation]) == {"demo.automation.detail": ["grants", "next_operations"]}


def test_the_class_finds_the_permissions_of_an_automation():
    assert {"missing_grants", "required_grants", "grants"} <= {
        name for _path, name, _by in texts_of(shared.output_schema(get("flow.flow.detail"))) if holds_an_action(name)
    }


def test_every_action_a_tools_answer_holds_reaches_the_model_by_its_words():
    assert unnamed_actions(tools()) == CALLED_BY_NAME
