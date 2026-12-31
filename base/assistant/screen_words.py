"""What the model reads of a value its screens name, and what it may give back.

With a code and its name side by side (``live.assistant.SCREEN_NAMES``) the model now and then wrote both («Esperando
(waiting)», «Restauración — comida (restaurant.food)»), however clearly it was asked for the name alone. So a value of
a closed list, and a record a person names in words (a tax category by its key: a reference ``as_said`` whose read
answers the key it takes), reach it as their name in place of the code: it cannot write a code it never reads. Where a
tool takes such a value, the name it gives back is taken as its code. A record named by its id keeps its id, which a
write needs and the model never writes, and a yes or no keeps its value, with their names beside them.
"""

import json
from typing import Any

from django.utils import translation
from live import assistant as shared
from live.context import OperationContext
from live.operations import Operation, registry


def told_by_name(op: Operation, answer: dict) -> dict:
    """``answer``, ``op``'s answer as the model reads it with the names of its codes beside them (``SCREEN_NAMES``),
    with each code its screens name written as that name; what is still named beside its value stays under it."""
    names = answer.get(shared.SCREEN_NAMES)
    if not isinstance(names, dict):
        return answer
    schema = shared.output_schema(op)
    told = _Told(names)
    answer = {key: value for key, value in answer.items() if key != shared.SCREEN_NAMES}
    answer = shared.each_datum(answer, schema, schema.get("$defs", {}), told.leaf)
    left = {path: rest for path, codes in names.items() if (rest := told.left(path, codes))}
    return {**answer, shared.SCREEN_NAMES: left} if left else answer


class _Told:
    """Each code with a name where it is written as that name (``used``), at the path ``live`` named it
    (``each_datum``): a list's items and the values of an object's open keys at their list's or object's."""

    def __init__(self, names: dict) -> None:
        self.names, self.used = names, set()

    def leaf(self, value: Any, prop: dict, at: shared.Datum) -> Any:
        name = self.names.get(at.path, {}).get(str(value)) if isinstance(value, str | int) else None
        if isinstance(value, bool) or not isinstance(name, str) or not _by_name(prop):
            return value
        self.used.add((at.path, str(value)))
        return name

    def left(self, path: str, codes: Any) -> dict:
        """The names at ``path`` still told beside their code: those of codes never written by their name."""
        return {code: name for code, name in codes.items() if (path, code) not in self.used} if isinstance(codes, dict) else {}


def _by_name(prop: dict) -> bool:
    """Whether a value its schema ``prop`` declares is told by its name: a closed list's, or a record's said in words."""
    if shared.REFERS in prop or prop.get("format") == "uuid":
        return said_in_words(prop) is not None
    return True


def said_in_words(prop: dict) -> tuple[Operation, str] | None:
    """The read and the datum by which a record its schema ``prop`` names is said in words and found again (``as_said``,
    its read answering that datum), or ``None``: a record named by its id, or by data of its own object besides."""
    refers = shared.refers_of(prop)
    if refers is None or refers.get("as_said") is not True or refers.get("within") or refers.get("unless"):
        return None
    read, by = registry.get(str(refers.get("read"))), refers.get("by")
    if read is None or not isinstance(by, str) or by not in shared.output_schema(read).get("properties", {}):
        return None
    return read, by


#: The mark of a text that is a JSON document of the data another operation takes
#: (``json_schema_extra={"json_of": "<operation>"}``, as the automation «Try it» takes): a name the model wrote in it is
#: taken as its code as that operation's would be.
JSON_OF = "json_of"


def given_as_codes(ctx: OperationContext, op: Operation, arguments: str) -> str:
    """``arguments`` (JSON text) with each name the model gave where ``op`` takes a code taken as that code; as they came
    when there is none."""
    try:
        data = json.loads(arguments or "{}")
    except ValueError:
        return arguments
    if not isinstance(data, dict):
        return arguments
    schema = shared.input_schema(op)
    with translation.override(ctx.language):
        given = _Given(ctx, op, schema.get("$defs", {})).take(data, schema, "", None)
    return arguments if given == data else json.dumps(given, ensure_ascii=False)


class _Given:
    """The model's data walked with ``op``'s input schema, each name of a code taken as the code."""

    def __init__(self, ctx: OperationContext, op: Operation, defs: dict) -> None:
        self.ctx, self.op, self.defs = ctx, op, defs

    def take(self, value: Any, prop: dict, name: str, mark: str | None) -> Any:
        value = self._of_its_kind(value, prop)
        prop = shared.fitting(value, prop, self.defs)
        mark = prop.get(shared.CHOICES_OF, mark)
        if isinstance(value, dict):
            props, others = prop.get("properties", {}), prop.get("additionalProperties")
            others = others if isinstance(others, dict) else {}
            return {key: self.take(inner, props.get(key, others), key, None) for key, inner in value.items()}
        if isinstance(value, list):
            items = prop.get("items")
            return [self.take(item, items if isinstance(items, dict) else {}, name, mark) for item in value]
        if not isinstance(value, str) or not value.strip():
            return value
        if shared.REFERS in prop:
            return self._found(value, prop)
        if JSON_OF in prop:
            its = registry.get(str(prop[JSON_OF]))
            return value if its is None else given_as_codes(self.ctx, its, value)
        return self._coded(value, name, mark, closed_codes(self.op, name, mark, prop))

    def _of_its_kind(self, value: Any, prop: dict) -> Any:
        """``value`` with the name given for the kind that tells which of ``prop``'s objects it is (the union's
        ``discriminator``, as an automation step's ``kind``) taken as its code: its schema is found by that code."""
        told = prop.get("discriminator")
        if not isinstance(value, dict) or not isinstance(told, dict):
            return value
        datum, kinds = told.get("propertyName"), told.get("mapping", {})
        said = value.get(datum)
        if not isinstance(said, str) or said in kinds:
            return value
        for code, ref in kinds.items():
            its = self.defs.get(ref.rsplit("/", 1)[-1], {}).get("properties", {}).get(datum, {})
            if self._coded(said, datum, its.get(shared.CHOICES_OF), (code,)) == code:
                return {**value, datum: code}
        return value

    def _coded(self, value: str, name: str, mark: str | None, codes: tuple | None) -> Any:
        if not codes or value in codes:
            return value
        said = value.strip().casefold()
        return next((code for code in codes if (shared.screen_name(self.op, name, mark, code) or "").casefold() == said), value)

    def _found(self, value: str, prop: dict) -> str:
        found = said_in_words(prop)
        if found is None:
            return value
        read, by = found
        failure, result = shared.run(self.ctx, read, {by: value})
        key = None if failure is not None else result.model_dump(mode="json").get(by)
        return key if isinstance(key, str) and key else value


def closed_codes(op: Operation, name: str, mark: str | None, prop: dict) -> tuple | None:
    """The codes of the datum ``name`` of ``op`` when it is a closed list: the ones its schema declares (``enum``), else
    its field's choices or the list its app declares; ``None`` when it is none."""
    if "enum" in prop:
        return tuple(value for value in prop["enum"] if value not in ("", None) and not isinstance(value, bool))
    if prop.get("type") not in ("integer", "string") or "format" in prop:
        return None
    app_label, field_name = shared.choices_of(op.app_label, name, {shared.CHOICES_OF: mark} if mark else {})
    for field in shared.model_fields(app_label, op.name.split(".")[1], field_name):
        if getattr(field, "flatchoices", None):
            return tuple(code for code, _label in field.flatchoices if code not in ("", None))
    config = shared.config_of(app_label)
    declared = config.choices.get(field_name) if config is not None else None
    return tuple(code for code, _label in declared) if declared else None
