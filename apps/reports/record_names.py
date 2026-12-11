"""The names of the records a source's columns name. A column of a list that holds the id or the key of a record of the
business (a product's categories, who served a sale, a product's tax category) carries the mark the assistant's card
names that record by (``refers``, ``base.schemas.assistant.names``); its source carries beside it the record's name, as
the same read answers it to the person, so a block groups and shows a category by its name, never by its id. The id
stays: it is what joins one source with another. A row that already says the name beside it (``customer_name``) keeps
its own, and a record the person may not read goes without one."""

from dataclasses import dataclass, field
from typing import Any

from live.assistant import refers_of
from live.context import OperationContext
from live.operations import Operation
from pydantic import BaseModel

from base.assistant.cards import record_name

#: The endings of a column that holds a record's id, its ids or its key, which its names' column goes without.
REFERENCE_ENDINGS = ("_ids", "_id", "_key")


@dataclass(frozen=True)
class Naming:
    """The column ``of`` that names a record (``many``: several, a list of them) and the column of its names beside it,
    with the schema that carries the mark (the column's, or its items')."""

    of: str
    column: str
    prop: dict
    many: bool


def namings(row: type[BaseModel], seen: list[str]) -> list[Naming]:
    """The columns of ``seen``, the ones of ``row`` the person sees, whose mark names a record, in their order, each with
    the column of its names: none where ``row`` already has that column."""
    properties = row.model_json_schema()["properties"]
    found: list[Naming] = []
    for name in seen:
        marked = _marked(properties.get(name, {}))
        column = _names_column(name, marked[1]) if marked else ""
        if marked and column not in row.model_fields and column not in {naming.column for naming in found}:
            found.append(Naming(name, column, *marked))
    return found


def _marked(prop: dict) -> tuple[dict, bool] | None:
    """The schema that marks ``prop`` as naming a record, and whether it names several: the column's own mark, or its
    items' for a list of them."""
    if refers_of(prop):
        return prop, False
    for branch in [prop, *prop.get("anyOf", [])]:
        items = branch.get("items")
        if isinstance(items, dict) and refers_of(items):
            return items, True
    return None


def _names_column(name: str, many: bool) -> str:
    """The column of the names of the column ``name``: «category_names» for «category_ids», «staff_name» for
    «staff_id», «tax_category_name» for «tax_category_key»."""
    stem = next((name.removesuffix(end) for end in REFERENCE_ENDINGS if name.endswith(end)), name)
    return f"{stem}_names" if many else f"{stem}_name"


def header(seen: list[str], found: list[Naming]) -> list[str]:
    """The columns of a source: those of ``seen``, each column of names right after the column it names."""
    beside = {naming.of: naming.column for naming in found}
    return [column for name in seen for column in (name, beside.get(name)) if column]


def told(naming: Naming) -> str:
    """How the model that writes a block's code is told of the column of names ``naming`` adds."""
    return f"{naming.column} (the name{'s' if naming.many else ''} of {naming.of})"


@dataclass
class Names:
    """The names of the records a source names, read as ``ctx``'s person (in their language) by the read each mark
    names, each record once however many rows name it."""

    ctx: OperationContext
    op: Operation
    known: dict[tuple[str, str], str | None] = field(default_factory=dict)

    def of(self, naming: Naming, value: Any) -> str | list[str] | None:
        """The name of the record ``value`` names in ``naming``'s column, or the names of its records; nothing for what
        cannot be read."""
        if naming.many:
            names = [self._one(naming, item) for item in value or ()]
            return [name for name in names if name]
        return None if value is None else self._one(naming, value)

    def _one(self, naming: Naming, value: Any) -> str | None:
        key = (naming.of, str(value))
        if key not in self.known:
            self.known[key] = record_name(self.op, self.ctx, str(value), naming.prop)
        return self.known[key]
