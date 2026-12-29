"""The names of the codes a source's columns hold. A column whose values are those of a closed list its screens name (a
customer's stage, «lead») carries beside it, in its source, the name its screens give each value in the language of
whoever asks («Contacto»), the one the assistant hears of that value in a tool's answer (``live.assistant.screen_name``):
a block groups and shows the stage by that name, never by its code nor by words the model makes up. The code stays: it
is what a filter takes."""

from dataclasses import dataclass, field
from typing import Any

from django.utils import translation
from live import assistant as shared
from live.operations import Operation
from pydantic import BaseModel

#: How the model that writes a block's code is told of a column of names.
TOLD = "the name the screens give each value of %(column)s: show and group by it, never by the code nor by words of your own"


@dataclass(frozen=True)
class Coding:
    """The column ``of`` that holds codes (``many``: a list of them) and the column of their names beside it, with the
    ``choices_of`` mark that names the field of its values."""

    of: str
    column: str
    mark: str | None
    many: bool


def codings(op: Operation, row: type[BaseModel], seen: list[str]) -> list[Coding]:
    """The columns of ``seen``, the ones of ``op``'s rows (``row``) the person sees, whose values its screens name, in
    their order, each with the column of its names: none where ``row`` already has that column."""
    schema = row.model_json_schema()
    properties, defs = schema["properties"], schema.get("$defs", {})
    found = []
    for name in seen:
        prop = shared.resolved(properties.get(name, {}), defs)
        items = shared.resolved(prop.get("items") or {}, defs)
        many = prop.get("type") == "array"
        mark = (items if many else prop).get(shared.CHOICES_OF, prop.get(shared.CHOICES_OF))
        column = f"{name}_names" if many else f"{name}_name"
        if column not in row.model_fields and _named(op, name, mark, _codes(op, name, mark, items if many else prop)):
            found.append(Coding(name, column, mark, many))
    return found


def _codes(op: Operation, name: str, mark: str | None, prop: dict) -> tuple:
    """The codes the column ``name`` may hold: the ones its schema declares (``enum``), else its field's choices or the
    closed list its app declares."""
    declared = [branch["enum"] for branch in [prop, *prop.get("anyOf", [])] if "enum" in branch]
    if declared:
        return tuple(value for value in declared[0] if value not in ("", None))
    app_label, field_name = shared.choices_of(op.app_label, name, {shared.CHOICES_OF: mark} if mark else {})
    for model_field in shared.model_fields(app_label, op.name.split(".")[1], field_name):
        if getattr(model_field, "flatchoices", None):
            return tuple(code for code, _label in model_field.flatchoices if code not in ("", None))
    config = shared.config_of(app_label)
    return tuple(code for code, _label in config.choices.get(field_name, ())) if config is not None else ()


def _named(op: Operation, name: str, mark: str | None, codes: tuple) -> bool:
    """Whether the screens name any of ``codes``; a yes or no is none: a block paints it as it is."""
    return any(shared.screen_name(op, name, mark, code) is not None for code in codes if not isinstance(code, bool))


def told(coding: Coding) -> str:
    """How the model that writes a block's code is told of the column of names ``coding`` adds."""
    return f"{coding.column} ({TOLD % {'column': coding.of}})"


@dataclass
class Names:
    """The names of the codes a source holds, in ``language``, each code once however many rows hold it."""

    op: Operation
    language: str
    known: dict[tuple[str, Any], str] = field(default_factory=dict)

    def of(self, coding: Coding, value: Any) -> str | list[str] | None:
        """The name of the code ``value`` of ``coding``'s column, or the names of its codes; nothing for no code."""
        if coding.many:
            return [self._one(coding, item) for item in value or ()]
        return None if value in (None, "") else self._one(coding, value)

    def _one(self, coding: Coding, value: Any) -> str:
        key = (coding.of, value)
        if key not in self.known:
            with translation.override(self.language):
                name = shared.screen_name(self.op, coding.of, coding.mark, value)
            self.known[key] = str(value) if name is None else name
        return self.known[key]
