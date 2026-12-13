"""Whether a write changes settings: what an app, or the person, keeps once (Sales › Settings, My profile), never a
record of their own. Its card says so (``settings``), and the line of @erplora/ui names every datum, the first too: no
datum of it is what the write is about, and a text alone («¡Gracias por su visita!») does not say which setting it is.

A change of a record names it: by its id, or by words that its own entity's read finds. A change that names none is
of settings, also when it sends a record as a setting's value (Services' default tax category)."""

from live import assistant as shared
from live.assistant import refers_of
from live.operations import Operation


def changes_settings(op: Operation) -> bool:
    """Whether ``op`` changes something (``update``, ``…_update``, ``…_set``) without naming a record of its own."""
    action = op.name.rsplit(".", 1)[-1]
    changes = action == "update" or action.endswith(("_update", "_set"))
    return changes and not _names_its_record(op)


def _names_its_record(op: Operation) -> bool:
    """Whether a datum of ``op`` names a record of its own entity: an id, or words its entity's read finds."""
    own = op.name.rsplit(".", 1)[0] + "."
    schema = shared.input_schema(op)
    defs = schema.get("$defs", {})
    for name, prop in schema.get("properties", {}).items():
        prop = shared.resolved(prop, defs)
        read = (refers_of(prop) or {}).get("read")
        if name in ("id", "ids") or prop.get("format") == "uuid" or (isinstance(read, str) and read.startswith(own)):
            return True
    return False
