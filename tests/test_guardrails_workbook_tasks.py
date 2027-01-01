"""Every operation the API serves takes part in a task of a WORKBOOK, and every operation a WORKBOOK cites exists.

The WORKBOOK of each app is its manual: each flow cites the operations it uses, in the «Flujos» column of a services
table or in its «Operaciones» key, and the API's documentation (``x-workbook``) and the catalogue of operations tell
each operation the tasks it takes part in (``base.workbook_tasks``).
"""

from pathlib import Path

import pytest
from django.conf import settings
from live.operations import registry

from base.workbook_tasks import operations_cited, tasks_of
from config.api import api

#: The operations the API serves that no task of a WORKBOOK uses yet, by app. Whoever knows the app writes the flow
#: that uses each one, or cites it in the flow that does, and its line goes: the list only shrinks.
WITHOUT_TASK = {
    "base": frozenset(
        {
            "base.operation.describe",
            "base.operation.index",
            "base.operation.name",
            "base.operation.preview",
            "base.operation.reach",
            "base.operation.words",
        }
    ),
    "kitchen": frozenset({"kitchen.station.printers"}),
    "printing": frozenset({"printing.printer.read_sheet"}),
    "reports": frozenset({"reports.block.csv"}),
    "table": frozenset({"table.hold.find"}),
    "whatsapp_inbox": frozenset({"whatsapp_inbox.template.detail"}),
}


@pytest.fixture(scope="module")
def calls() -> dict[str, dict]:
    """Each call of the API's documentation, by the name of its operation."""
    paths = api.get_openapi_schema()["paths"].values()
    return {call["operationId"]: call for path in paths for call in path.values() if call["operationId"] in registry}


def without_task(calls: dict[str, dict]) -> dict[str, set[str]]:
    found: dict[str, set[str]] = {}
    for name in calls:
        if not tasks_of(name):
            found.setdefault(registry[name].app_label, set()).add(name)
    return found


def test_every_operation_the_api_serves_takes_part_in_a_task(calls):
    missing = {app: names - WITHOUT_TASK.get(app, frozenset()) for app, names in without_task(calls).items()}
    assert {app: sorted(names) for app, names in missing.items() if names} == {}


def test_the_list_has_only_operations_the_api_serves_still_without_a_task(calls):
    found = without_task(calls)
    stale = {app: names - found.get(app, set()) for app, names in WITHOUT_TASK.items()}
    assert {app: sorted(names) for app, names in stale.items() if names} == {}, "take them out of WITHOUT_TASK"


def test_every_operation_a_workbook_cites_exists():
    # A model a table names beside the operations (``tax.TaxCategory``) is no operation.
    cited = operations_cited(Path(settings.BASE_DIR))
    unknown = {flow: [name for name in names if name.islower() and name not in registry] for flow, names in cited.items()}
    assert {flow: names for flow, names in unknown.items() if names} == {}


def test_each_call_names_the_tasks_of_its_operation(calls):
    assert {name: call["x-workbook"] for name, call in calls.items() if call["x-workbook"] != tasks_of(name)} == {}
    assert {"id": "APPOINTMENT-F03", "title": "Confirm a pending appointment"} in calls[
        "appointment.appointment.confirm"
    ]["x-workbook"]


def test_each_call_lists_in_its_description_the_tasks_of_its_operation(calls):
    described = calls["appointment.appointment.confirm"]["description"]
    assert "**In the manual:**" in described
    assert "- Confirm a pending appointment (`APPOINTMENT-F03`)" in described
    assert calls["appointment.appointment.confirm"]["x-call"]["operation"] == "appointment.appointment.confirm"
