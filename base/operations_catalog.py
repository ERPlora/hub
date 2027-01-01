"""The catalogue of the Hub's operations, by app: what each one is for, the data it takes and what it answers.

All of it comes from the operations' own declarations: their schemas, their docstrings and the routes of the API, read
from the document of the API the process keeps (``base.api_docs``). What an operation says to the assistant (``ai=``)
is not read.
"""

import json
from collections import defaultdict

from django.core.serializers.json import DjangoJSONEncoder
from django.utils.translation import override
from live.operations import Operation, registry
from pydantic.errors import PydanticUserError

from base import api_docs
from base.operation_description import description_of


class OperationsCatalogError(Exception):
    """An operation whose contract cannot be written as JSON."""


def build_catalog() -> dict[str, dict[str, dict]]:
    """The contract of every operation, by app and by name; its texts in English."""
    with override("en"):
        contracts = {name: _contract(op) for name, op in sorted(registry.items())}
    routes = api_docs.routes()
    apps: dict[str, dict] = defaultdict(dict)
    for name, contract in contracts.items():
        apps[registry[name].app_label][name] = contract | {"route": routes.get(name)}
    return dict(apps)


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
