"""What is missing for the API's documentation to tell an operation whole, and the apps that still miss something.

The assistant and the agent know of an operation only what its documentation says: what it is for, the data it takes and
an example of them.
"""

import json
from collections.abc import Iterator

from live.operations import Operation, registry
from pydantic import BaseModel, TypeAdapter, ValidationError

from base.operation_description import description_of
from base.operations_told import _purpose

#: The apps with an operation that is not told whole. The list only shrinks: none ever comes in.
PENDING = frozenset(
    """
    agent
    appointment
    attendance
    base
    cash_register
    chat
    combo
    customer
    demo
    email_inbox
    expense
    flow
    inventory
    invoice
    kitchen
    modifier
    online_booking
    online_order
    pricing
    printing
    redsys
    reports
    reservation
    sale
    sales_order
    schedule
    service
    staff
    table
    task
    tax
    tip
    verifactu
    website
    whatsapp_inbox
    """.split()
)

NO_DESCRIPTION = "no description"
LONG_PURPOSE = "its first sentence does not fit where an operation is chosen"
NO_EXAMPLE = "no example of what it takes"


def routed() -> list[Operation]:
    """The operations the API serves."""
    from config.api import api

    paths = api.get_openapi_schema()["paths"].values()
    return [registry[call["operationId"]] for path in paths for call in path.values() if call["operationId"] in registry]


def missing(op: Operation) -> list[str]:
    """What keeps ``op`` from being told whole."""
    said = description_of(op)
    gaps = [] if said else [NO_DESCRIPTION]
    if _purpose(said).endswith("…"):
        gaps.append(LONG_PURPOSE)
    if op.input.model_fields and not any(examples(op)):
        gaps.append(NO_EXAMPLE)
    return gaps


def examples(op: Operation) -> Iterator[tuple[str, object]]:
    """Each example of what ``op`` takes: of all of it (``""``) or of one of its data, by its name."""
    extra = op.input.model_config.get("json_schema_extra")
    yield from (("", one) for one in (extra or {}).get("examples", []))
    for name, field in op.input.model_fields.items():
        yield from ((name, one) for one in field.examples or [])


def refused(op: Operation) -> list[str]:
    """Why each example that ``op`` would not take is no example: a value it refuses or a datum it does not have."""
    return [why for name, one in examples(op) if (why := _refusal(op, name, one))]


def _refusal(op: Operation, name: str, example: object) -> str:
    # As JSON, which is how a call sends it. One datum is read with the rules of its own field.
    takes = TypeAdapter(op.input.model_fields[name].rebuild_annotation() if name else op.input)
    try:
        unknown = _unknown(takes.validate_json(json.dumps(example)), example)
    except ValidationError as error:
        return f"{op.name} {name or 'example'}: {error.errors(include_url=False, include_context=False)}"
    return f"{op.name} {name or 'example'}: takes no {', '.join(unknown)}" if unknown else ""


def _unknown(taken: object, said: object) -> list[str]:
    """The data of ``said`` that the schema it was read as, ``taken``, has not."""
    if isinstance(said, list) and isinstance(taken, list | tuple):
        return [name for one, its in zip(taken, said, strict=False) for name in _unknown(one, its)]
    if not isinstance(said, dict) or not isinstance(taken, BaseModel):
        return []
    fields = type(taken).model_fields
    inner = [_unknown(getattr(taken, name), value) for name, value in said.items() if name in fields]
    return [name for name in said if name not in fields] + [name for one in inner for name in one]
