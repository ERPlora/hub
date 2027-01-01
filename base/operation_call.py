"""What the API's documentation adds to each operation after what it says of itself: how it is called, with the example
of its input, and the tasks of the manual it takes part in (``base.workbook_tasks``).

The catalogue of operations does not carry it: it tells the name, the contract and the example apart.
"""

import json
from collections.abc import Mapping, Sequence

from django.core.serializers.json import DjangoJSONEncoder
from live.operations import Operation
from pydantic import BaseModel

CLIENT = "client.api.call"
HOW_TO_CALL = "**How to call it:**"
IN_THE_MANUAL = "**In the manual:**"
#: The data of a call whose operation takes some and shows no example of them.
TO_FILL_IN = "{...}"


def call_of(name: str) -> dict[str, str]:
    return {"client": CLIENT, "operation": name}


def described(said: str, op: Operation, method: str, path: str, tasks: Sequence[Mapping[str, str]]) -> str:
    """``said`` followed by how ``op`` is called, through the client and on ``method`` ``path``, and by the tasks."""
    call = f"{CLIENT}('{op.name}', {_example(op.input)})"
    how = f"{HOW_TO_CALL}\n\n```js\n{call}\n```\n\nWith an API key: `{method.upper()} {path}`"
    manual = "\n".join(f"- {task['title']} (`{task['id']}`)" for task in tasks)
    return "\n\n".join(part for part in (said, how, f"{IN_THE_MANUAL}\n\n{manual}" if tasks else "") if part)


def written(description: str) -> str:
    """What ``description`` says before what ``described`` adds."""
    return description.partition(HOW_TO_CALL)[0].rstrip()


def _example(input: type[BaseModel]) -> str:
    """The first example of all of ``input`` or, without one, the first of each datum that has one while every datum
    it requires does."""
    # From the model, not from a JSON schema of it: a schema generated while the document is built counts as one of
    # its own, and this one would be named after no app.
    extra = input.model_config.get("json_schema_extra")
    if isinstance(extra, dict) and (examples := extra.get("examples")):
        return _compact(examples[0])
    fields = input.model_fields
    its_own = {field.alias or name: field.examples[0] for name, field in fields.items() if field.examples}
    required = {field.alias or name for name, field in fields.items() if field.is_required()}
    if its_own and required <= set(its_own):
        return _compact(its_own)
    return TO_FILL_IN if fields else "{}"


def _compact(example: object) -> str:
    return json.dumps(example, cls=DjangoJSONEncoder, ensure_ascii=False, separators=(",", ":"))
