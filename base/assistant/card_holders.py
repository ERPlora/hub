"""What holds a record the card of a write names by its id, said right after it: a course goes with its menu, as two
menus may each have a course with one name, so the person knows which one the yes is for before giving it. The mark
of the datum names the data of its read's answer that say the holders and their titles (``HELD_IN``,
``base.schemas.assistant.held_in``); the read runs as the person, as the one that names the record does, and a holder
it cannot read, or without a name, is not said. Only a datum of the write itself: a list says its records one after
another, and a holder beside each would run into the next one."""

from typing import Any

from django.utils.translation import gettext
from live import assistant as shared
from live.assistant import refers_of
from live.context import OperationContext
from live.operations import Operation, registry

from . import card_reads

#: The key of a ``refers`` mark that names, by the data of its read's answer, what holds the record and their titles:
#: ``[[datum, title], …]``, in the order the card says them.
HELD_IN = "held_in"


def said(op: Operation, ctx: OperationContext, fields: list[dict], taken: dict) -> list[dict]:
    """``fields`` with, right after each datum that names a record its mark says is held in others, those others by
    their titles and their names. ``taken``: the data as the write takes them."""
    props = shared.input_schema(op).get("properties", {})
    shown: list[dict] = []
    for field in fields:
        shown += [field, *_holders(op, ctx, props.get(field["name"]), field["name"], taken)]
    return shown


def _holders(op: Operation, ctx: OperationContext, prop: Any, name: str, taken: dict) -> list[dict]:
    declared = refers_of(prop) if isinstance(prop, dict) else None
    titles = declared.get(HELD_IN) if declared else None
    read = registry.get(declared.get("read")) if titles else None
    if read is None or not isinstance(taken.get(name), str):
        return []
    beside = {datum: taken[datum] for datum in declared.get("within", ()) if taken.get(datum) not in (None, "")}
    failure, answer = card_reads.run(ctx, op, read, {**beside, declared.get("by"): taken[name]})
    if failure is not None:
        return []
    named = answer.model_dump(mode="json")
    return [
        {"name": datum, "label": gettext(title), "kind": "text", "value": named[datum], "titled": True}
        for datum, title in titles
        if isinstance(named.get(datum), str) and named[datum].strip()
    ]
