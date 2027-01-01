"""How the screens say each datum an operation takes: its name in the person's language, the names of its options, and
whether it is an amount, a secret, a record another read names or a datum the card leaves out.

All of it comes from what the operation's schema and the models of its app already declare. The assistant of the
browser writes with it the data of the card a person confirms.
"""

from collections.abc import Iterator

from live import assistant as shared
from live.errors import NotFound
from live.operations import Operation, registry

#: How deep an object inside another is told: a schema may hold itself.
MAX_DEPTH = 4
#: The currency is in the datum itself.
NO_READ = {"read": "", "param": "", "code": ""}
#: The marks of a datum the person never reads: the key of an attempt and a datum of the system.
HIDDEN_MARKS = ("attempt_key", "system")


def named(name: str) -> Operation:
    """The operation ``name``; ``NotFound`` when there is none."""
    op = registry.get(name)
    if op is None:
        raise NotFound(f'There is no operation "{name}".', code="base.operation_missing")
    return op


def words_of(name: str) -> dict[str, dict]:
    """The words of each datum the operation ``name`` takes, in the active language."""
    op = named(name)
    return datum_words(op, shared.input_schema(op))


def risk_of(name: str) -> str:
    """``high`` when the app of the operation ``name`` declares it dangerous, ``normal`` otherwise."""
    return shared.risk(named(name))


def datum_words(op: Operation, schema: dict) -> dict[str, dict]:
    """The words of each property of ``schema``, an object ``op`` takes."""
    return _properties(op, schema, schema.get("$defs", {}), 0)


def _properties(op: Operation, schema: dict, defs: dict, depth: int) -> dict[str, dict]:
    if depth > MAX_DEPTH:
        return {}
    return {name: _words(op, name, prop, defs, depth) for name, prop in schema.get("properties", {}).items()}


def _words(op: Operation, name: str, prop: dict, defs: dict, depth: int) -> dict:
    """One datum, a list by what each of its items is and a union by what any of its branches says."""
    shapes = list(_shapes(prop, defs))
    refers = _first(shapes, shared.REFERS)
    currency = _first(shapes, "currency")
    return {
        "label": shared.label(op, name, prop.get("title")),
        "money": any(map(shared.is_money, shapes)),
        "number": any(shape.get("type") == "number" for shape in shapes),
        "secret": any(shape.get("format") == "password" or shape.get("writeOnly") is True for shape in shapes),
        "options": {code: label for shape in shapes for code, label in _options(op, name, shape)},
        "refers": _record_read(refers) if isinstance(refers, dict) else None,
        "currency": _read_by(currency) if isinstance(currency, dict) else dict(NO_READ) if currency else None,
        "fields": _union(op, shapes, defs, depth + 1),
        "hidden": any(shape.get(mark) is True for shape in shapes for mark in HIDDEN_MARKS),
        "input_of": _first(shapes, "input_of"),
    }


def _union(op: Operation, shapes: list[dict], defs: dict, depth: int) -> dict[str, dict]:
    """The data of what a datum may be: one that several branches of a union take, with the options of all of them (the
    ``kind`` of each step of an automation)."""
    merged: dict[str, dict] = {}
    for shape in shapes:
        for key, said in _properties(op, shape, defs, depth).items():
            options = {**merged[key]["options"], **said["options"]} if key in merged else said["options"]
            merged[key] = {**said, "options": options}
    return merged


def _read_by(mark: dict) -> dict:
    """``mark`` with the datum its read takes as ``param``: in what a screen receives, ``by`` is who did something."""
    return {"param" if key == "by" else key: value for key, value in mark.items()}


def _record_read(mark: dict) -> dict:
    """``mark`` as the card reads it: ``unless``, the data of its own object that, when they come, name the record
    instead (its id beside its name), so the card shows only one of them."""
    name = mark["name"]
    names = [name] if isinstance(name, str) else name
    return {**_read_by(mark), "name": names, "within": mark.get("within", []), "unless": mark.get("unless", [])}


def record_read(name: str, path: str) -> dict | None:
    """The read that names the record the datum at ``path`` (``payments.method``: ``method`` of each payment) of the
    operation ``name`` takes, as its words say it; ``None`` when no datum is there or it names no record."""
    schema = shared.input_schema(named(name))
    defs = schema.get("$defs", {})
    shapes = [schema]
    for key in path.split("."):
        held = [shape["properties"][key] for shape in shapes if key in shape.get("properties", {})]
        shapes = [inner for prop in held for inner in _shapes(prop, defs)]
    refers = _first(shapes, shared.REFERS)
    return _record_read(refers) if isinstance(refers, dict) else None


def _shapes(prop: dict, defs: dict) -> Iterator[dict]:
    """What ``prop`` may be, with the marks it carries itself: each branch of its union, each item of its list."""
    ref = prop.get("$ref")
    if ref:
        prop = {**defs.get(ref.rsplit("/", 1)[-1], {}), **{key: value for key, value in prop.items() if key != "$ref"}}
    branches = [*prop.get("anyOf", []), *prop.get("oneOf", [])]
    own = {key: value for key, value in prop.items() if key not in ("anyOf", "oneOf")}
    if branches:
        for branch in branches:
            yield from _shapes({**branch, **own}, defs)
    elif isinstance(prop.get("items"), dict):
        marks = {key: prop[key] for key in (shared.CHOICES_OF, shared.REFERS, *HIDDEN_MARKS) if key in prop}
        yield from _shapes({**marks, **prop["items"]}, defs)
    else:
        yield prop


def _first(shapes: list[dict], mark: str) -> object:
    return next((shape[mark] for shape in shapes if shape.get(mark)), None)


def _options(op: Operation, name: str, shape: dict) -> Iterator[tuple[str, str]]:
    """The values of a closed list that have a name, each with it: one alone (``const``) too."""
    app_label, field = shared.choices_of(op.app_label, name, shape)
    for value in [*shape.get("enum", []), *([shape["const"]] if "const" in shape else [])]:
        label = shared.choice_label(app_label, op.name.split(".")[1], field, value)
        if label is not None:
            yield str(value), str(label)
