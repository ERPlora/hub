"""The catalogue of the Hub's operations, by app: what each one is for, the data it takes and what it answers.

All of it comes from the operations' own declarations: their schemas, their docstrings and the routes of the API, read
from the document of the API the process keeps (``base.api_docs``). What an operation says to the assistant (``ai=``)
is not read; the tasks each one takes part in come from the WORKBOOKs (``base.workbook_tasks``).
"""

import json
from collections import defaultdict
from collections.abc import Iterator

from django.core.serializers.json import DjangoJSONEncoder
from django.utils.translation import override
from live.operations import Operation, registry
from pydantic.errors import PydanticUserError

from base import api_docs
from base.operation_description import description_of
from base.workbook_tasks import tasks_of


class OperationsCatalogError(Exception):
    """An operation whose contract cannot be written as JSON."""


def contracts_by_app() -> Iterator[tuple[str, dict[str, dict]]]:
    """Each app, in order, with the contract of each of its operations by name; its texts in English. One app at a time:
    all of them at once take far more memory than the text they are told as."""
    routes = api_docs.routes()
    apps: dict[str, list[Operation]] = defaultdict(list)
    for _, op in sorted(registry.items()):
        apps[op.app_label].append(op)
    for app, operations in sorted(apps.items()):
        with override("en"):
            contracts = {op.name: _contract(op) for op in operations}
        yield app, {name: contract | {"route": routes.get(name), "tasks": tasks_of(name)} for name, contract in contracts.items()}


def _contract(op: Operation) -> dict:
    try:
        contract = {
            "name": op.name,
            "kind": op.kind,
            "permission": op.permission,
            "description": description_of(op),
            "input": op.input.model_json_schema(mode="validation"),
            "output": op.output.model_json_schema(mode="serialization"),
        }
        # Lazy translations become text here, while English is the active language.
        return json.loads(json.dumps(contract, cls=DjangoJSONEncoder))
    except (PydanticUserError, TypeError, ValueError) as error:
        raise OperationsCatalogError(f"{op.name} cannot be written as JSON: {error}") from error
