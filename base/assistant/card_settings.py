"""Whether a write changes settings: what an app, or the person, keeps once (Sales › Settings, My profile), never a
record of their own. Its card says so (``settings``), and the line of @erplora/ui names every datum, the first too: no
datum of it is what the write is about, and a text alone («¡Gracias por su visita!») does not say which setting it is.

A change of a record names it: by its id, or by words that its own entity's read finds. A change that names none is
of settings, also when it sends a record as a setting's value (Services' default tax category), and when a read of the
settings finds it (Printing's printer of a function): an app keeps its settings once, with no record of their own."""

from live import assistant as shared
from live.assistant import refers_of
from live.operations import Operation


def changes_settings(op: Operation) -> bool:
    """Whether ``op`` changes something (``update``, ``…_update``, ``…_set``) without naming a record of its own."""
    action = op.name.rsplit(".", 1)[-1]
    changes = action == "update" or action.endswith(("_update", "_set"))
    return changes and not _names_its_record(op)


def _names_its_record(op: Operation) -> bool:
    """Whether a datum of ``op`` names a record of its own entity: an id, or words its entity's read finds, unless that
    entity is the app's settings, which have no records."""
    entity = op.name.rsplit(".", 1)[0]
    own = None if entity.endswith(".settings") else entity + "."
    schema = shared.input_schema(op)
    defs = schema.get("$defs", {})
    for name, prop in schema.get("properties", {}).items():
        prop = shared.resolved(prop, defs)
        read = (refers_of(prop) or {}).get("read")
        finds_its_own = own is not None and isinstance(read, str) and read.startswith(own)
        if name in ("id", "ids") or prop.get("format") == "uuid" or finds_its_own:
            return True
    return False
