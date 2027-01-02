"""The form of an operation as a screen paints it: each datum it takes in the order its model declares them, with its
name in the person's language, the control it is typed with, whether it is required, its limits, its options, an
example, its default, what it says under it and, for one that names a record, where that record is searched.

All of it comes from the operation's schema and the models of its app, as its words do (``base.operation_words``): a
screen that paints it repeats none of it. A datum the card never shows is left out, and so is one whose schema says
``"form": False``; a list or an object is a screen's own to lay out. A text its model keeps in a ``TextField`` is typed
in several lines, as Django's own forms do.
"""

from functools import cache

from django.db import models
from django.utils import translation
from django.utils.translation import gettext
from live import assistant as shared
from live.operations import Operation, registry

from base import operation_words
from base.phones import PHONE_HINT

#: The mark of a datum no form shows (``json_schema_extra={"form": False}``); the API and the assistant still take it.
FORM = "form"
#: The controls of the formats a schema declares: JSON Schema's ``email`` and the ``phone`` of pydantic's phone numbers.
FORMATS = {"date": "date", "time": "time", "date-time": "datetime", "email": "email", "phone": "phone"}
TYPES = {"boolean": "switch", "integer": "integer", "number": "number"}
#: The mark of what a form says under a datum (``json_schema_extra={"hint": gettext_noop(…)}``), as the catalogs say it.
HINT = "hint"
#: What a form says under the datum of each control, when its schema says nothing.
HINTS = {"phone": PHONE_HINT}
#: The data a row of a list names its record by, after the ones the read that names it answers.
ROW_NAMES = ("display_name", "name")
LIMITS = {"min_length": "minLength", "max_length": "maxLength", "minimum": "minimum", "maximum": "maximum"}
SCALARS = (str, int, float, bool)


def form_of(name: str) -> dict:
    """The form of the operation ``name`` in the active language, built once per operation and language."""
    return _form(name, translation.get_language())


@cache
def _form(name: str, language: str | None) -> dict:
    op = operation_words.named(name)
    with translation.override(language):
        return {"operation": op.name, "fields": form_fields(op, shared.input_schema(op))}


def form_fields(op: Operation, schema: dict) -> list[dict]:
    """The fields of ``schema``, an object ``op`` takes, as its form shows them."""
    defs = schema.get("$defs", {})
    required = set(schema.get("required", []))
    words = operation_words.datum_words(op, schema)
    fields = []
    for name, prop in schema.get("properties", {}).items():
        shape = _scalar(prop, defs)
        if shape is None or words[name]["hidden"] or prop.get(FORM) is False:
            continue
        fields.append({**_field(op, name, prop, shape, words[name]), "required": name in required})
    return fields


def _scalar(prop: dict, defs: dict) -> dict | None:
    """What a form types ``prop`` as: the first branch of its union that is not null; nothing for a list or an object."""
    shape = shared.resolved(prop, defs)
    if shape.get("type") in ("array", "object") or "properties" in shape:
        return None
    return shape


def _kind(op: Operation, name: str, shape: dict, words: dict) -> str:
    if words["money"]:
        return "money"
    if "enum" in shape or "const" in shape:
        return "choice"
    if shape.get("format") in FORMATS:
        return FORMATS[shape["format"]]
    if shape.get("type") == "string" and _long_text(op, name):
        return "textarea"
    return TYPES.get(shape.get("type", ""), "text")


def _long_text(op: Operation, name: str) -> bool:
    """Whether the model of the operation's records keeps the datum ``name`` as a long text (a ``TextField``)."""
    found = shared.model_fields(op.app_label, op.name.split(".")[1], name)
    return bool(found) and isinstance(found[0], models.TextField)


def _field(op: Operation, name: str, prop: dict, shape: dict, words: dict) -> dict:
    """The datum ``name`` as its form shows it; whether it is required is its object's to say."""
    search = _search(words["refers"])
    kind = "reference" if search else _kind(op, name, shape, words)
    values = [*shape.get("enum", []), *([shape["const"]] if "const" in shape else [])]
    default = prop.get("default")
    return {
        "name": name,
        "label": words["label"],
        "kind": kind,
        **{key: shape.get(limit) for key, limit in LIMITS.items()},
        "options": [{"value": str(value), "label": words["options"].get(str(value), str(value))} for value in values],
        "placeholder": _example(prop, shape),
        "default": default if isinstance(default, SCALARS) else None,
        "hint": _hint(prop, kind),
        "search": search,
    }


def _hint(prop: dict, kind: str) -> str:
    """What the form says under the datum, in the active language: what its schema says, else what its control says."""
    hint = prop.get(HINT) or HINTS.get(kind)
    return gettext(hint) if hint else ""


def _search(refers: dict | None) -> dict | None:
    """Where a person searches the record a datum names (``refers``): the list of its records, by the value the datum
    takes and the name its rows give; nothing when no such list takes a search."""
    listing = _listing(refers["read"]) if refers else None
    if listing is None:
        return None
    read, row = listing
    label = next((datum for datum in (*refers["name"], *ROW_NAMES) if datum in row), None)
    if refers["param"] not in row or label is None:
        return None
    return {"read": read, "value": refers["param"], "label": label}


@cache
def _listing(read: str) -> tuple[str, frozenset[str]] | None:
    """The list of the records ``read`` names one of (``<app>.<entity>.list``), when it takes a search: its name and the
    data of its rows."""
    app, entity, *_ = read.split(".")
    listing = registry.get(f"{app}.{entity}.list")
    if listing is None or "search" not in shared.input_schema(listing).get("properties", {}):
        return None
    answer = shared.output_schema(listing)
    rows = answer.get("properties", {}).get("rows", {})
    row = next(operation_words.shapes(rows, answer.get("$defs", {})), {})
    return listing.name, frozenset(row.get("properties", {}))


def _example(prop: dict, shape: dict) -> str:
    """The first example the schema gives, as the catalogs say it in the active language; ``''`` without one."""
    examples = prop.get("examples") or shape.get("examples") or []
    first = examples[0] if examples else ""
    return gettext(first) if isinstance(first, str) and first else ""
