"""The form of an operation as a screen paints it: each datum it takes in the order its model declares them, with its
name in the person's language, the control it is typed with, whether it is required, its limits, its options, an
example and its default.

All of it comes from the operation's schema and the models of its app, as its words do (``base.operation_words``): a
screen that paints it repeats none of it. A datum the card never shows is left out, and so is one whose schema says
``"form": False``; a list or an object is a screen's own to lay out.
"""

from functools import cache

from django.utils import translation
from django.utils.translation import gettext
from live import assistant as shared
from live.operations import Operation

from base import operation_words

#: The mark of a datum no form shows (``json_schema_extra={"form": False}``); the API and the assistant still take it.
FORM = "form"
FORMATS = {"date": "date", "time": "time", "date-time": "datetime"}
TYPES = {"boolean": "switch", "integer": "integer", "number": "number"}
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
        fields.append(_field(name, prop, shape, words[name], name in required))
    return fields


def _scalar(prop: dict, defs: dict) -> dict | None:
    """What a form types ``prop`` as: the first branch of its union that is not null; nothing for a list or an object."""
    shape = shared.resolved(prop, defs)
    if shape.get("type") in ("array", "object") or "properties" in shape:
        return None
    return shape


def _kind(shape: dict) -> str:
    if "enum" in shape or "const" in shape:
        return "choice"
    return FORMATS.get(shape.get("format", "")) or TYPES.get(shape.get("type", ""), "text")


def _field(name: str, prop: dict, shape: dict, words: dict, required: bool) -> dict:
    kind = _kind(shape)
    values = [*shape.get("enum", []), *([shape["const"]] if "const" in shape else [])]
    default = prop.get("default")
    return {
        "name": name,
        "label": words["label"],
        "kind": kind,
        "required": required,
        **{key: shape.get(limit) for key, limit in LIMITS.items()},
        "options": [{"value": str(value), "label": words["options"].get(str(value), str(value))} for value in values],
        "placeholder": _example(prop, shape),
        "default": default if isinstance(default, SCALARS) else None,
    }


def _example(prop: dict, shape: dict) -> str:
    """The first example the schema gives, as the catalogs say it in the active language; ``''`` without one."""
    examples = prop.get("examples") or shape.get("examples") or []
    first = examples[0] if examples else ""
    return gettext(first) if isinstance(first, str) and first else ""
