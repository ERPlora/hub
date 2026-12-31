"""The writes whose input takes the key of the caller's attempt (``base.attempt_key``), by the names of those fields.

The assistant of the browser puts that key itself, as a screen does, because its model can neither make one up nor keep
it for a retry; the page knows the field by the mark of the schema, since each app names it in its own way
(``client_message_id``, ``client_key``, ``attempt_key``…)."""

from functools import cache

from live.assistant import input_schema, is_attempt_key, resolved
from live.operations import registry


@cache
def attempt_fields() -> dict[str, list[str]]:
    """Each write with such a field, sorted by name, with its marked fields in the order of its schema."""
    fields: dict[str, list[str]] = {}
    for name, operation in sorted(registry.items()):
        if operation.kind != "command":
            continue
        schema = input_schema(operation)
        defs = schema.get("$defs", {})
        marked = [field for field, prop in schema.get("properties", {}).items() if is_attempt_key(resolved(prop, defs))]
        if marked:
            fields[name] = marked
    return fields
