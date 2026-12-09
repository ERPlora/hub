"""The card of a write that takes a record by the words a person said says the record it found, never only the words
(BASE-F97). A ticket said «ZZA-Barra» showed «Ticket: ZZA-Barra» and the yes deleted «ZZA-Barra a mano · #0023»:
the card has to read that datum as the write will find it (``names(<read>, by=<the datum>)``) and, when the datum is
the write's own, the write checks it with that read before any card (``"check": <read>``), so a name several records
fit, or none, draws no card and the model asks which one (hub#1217, hub#1218, hub#1219, hub#3355).

A text takes a record by words when its object also takes that record by its id: ``<datum>_id`` beside it, the id it
says it is the name of (``name_of``), or the write's own ``id`` when the text is named as the write's entity (a menu
said by its name beside the menu's ``id``).
"""

import dataclasses
from uuid import UUID

from live import assistant as shared
from live.assistant import NAME_OF, REFERS
from live.operations import Operation
from ninja import Field, Schema

from base.assistant.cards import check_of
from base.schemas.assistant import names
from base.tests.card_values import writes

#: The texts of the assistant's writes that take a record by words and whose card still says the words, not the record
#: they find, by app (hub#3364). Only ever lower: an app that reads its own lowers its number here, and none comes in.
SAID_AS_SAID: dict[str, int] = {
    "appointment": 28,
    "cart_checkout": 8,
    "cash_register": 5,
    "combo": 15,
    "customer": 18,
    "email_inbox": 8,
    "flow": 6,
    "inventory": 6,
    "invoice": 17,
    "kitchen": 5,
    "modifier": 9,
    "online_booking": 5,
    "online_order": 1,
    "payment": 5,
    "pricing": 25,
    "printing": 5,
    "reservation": 14,
    "sale": 29,
    "schedule": 4,
    "service": 20,
    "staff": 8,
    "table": 20,
    "task": 8,
    "tip": 12,
    "verifactu": 6,
    "whatsapp_inbox": 9,
}


def _objects(prop: dict, defs: dict, path: str = "", depth: int = 0) -> list[tuple[str, dict]]:
    """Each object of the schema ``prop`` at any depth, by the path of its datum, with its properties."""
    if depth > 8:  # a schema that names itself
        return []
    prop = shared.resolved(prop, defs)
    props = prop.get("properties", {})
    found = [(path, props)] if props else []
    for name, inner in props.items():
        found += _objects(inner, defs, f"{path}.{name}" if path else name, depth + 1)
    if isinstance(prop.get("items"), dict):
        found += _objects(prop["items"], defs, f"{path}[]", depth + 1)
    return found


def _is_text(prop: dict) -> bool:
    return prop.get("type") == "string" and "format" not in prop and "enum" not in prop


def _is_record(prop: dict | None, defs: dict) -> bool:
    if prop is None:
        return False
    prop = shared.resolved(prop, defs)
    return REFERS in prop or prop.get("format") == "uuid"


def _its_id(name: str, prop: dict, props: dict, entity: str) -> str | None:
    """The datum of its own object that takes, by its id, the record the text ``name`` takes by words, or ``None``."""
    if f"{name}_id" in props:
        return f"{name}_id"
    if isinstance(prop.get(NAME_OF), str):
        return prop[NAME_OF]
    return "id" if name == entity else None


def _taken_by_words(schema: dict, entity: str) -> list[tuple[str, str, dict]]:
    """Each text of ``schema``, at any depth, that takes a record by words: the path of its object, its name and its
    schema."""
    defs = schema.get("$defs", {})
    found = []
    for path, props in _objects(schema, defs):
        for name, prop in props.items():
            prop = shared.resolved(prop, defs)
            its_id = _its_id(name, prop, props, entity)
            if _is_text(prop) and its_id is not None and _is_record(props.get(its_id), defs):
                found.append((path, name, prop))
    return found


def _said_as_found(path: str, name: str, prop: dict, checks: set[str]) -> bool:
    """Whether the card reads the text ``name`` as the write will find it: marked by what was said, and, on the write's
    own data (no ``path``), checked by the write with that same read."""
    mark = shared.refers_of(prop)
    if mark is None or mark.get("by") != name:
        return False
    return bool(path) or mark["read"] in checks


def said_as_said(op: Operation) -> list[str]:
    """The texts of ``op``'s input, at any depth, that take a record by words and that its card does not read as the
    write will find it: no ``refers`` mark read by that text itself, or, on the write's own data, a write that does not
    check it with that read before its card."""
    declared = check_of(op)
    checks = {declared} if isinstance(declared, str) else set(declared or ())
    return [
        f"{path}.{name}" if path else name
        for path, name, prop in _taken_by_words(op.input.model_json_schema(), op.name.split(".")[1])
        if not _said_as_found(path, name, prop, checks)
    ]


def by_app(operations) -> dict[str, int]:
    counted: dict[str, int] = {}
    for op in operations:
        found = said_as_said(op)
        if found:
            counted[op.app_label] = counted.get(op.app_label, 0) + len(found)
    return dict(sorted(counted.items()))


def test_every_record_a_write_takes_by_words_is_said_as_found_but_the_known_ones():
    """A new text that takes a record by words and whose card says only the words fails here; a fixed one lowers its
    number."""
    assert by_app(writes()) == SAID_AS_SAID


# ── Positive controls: what the ratchet counts and what it does not ───────────────────────────────────────────────────

A_THING = names("demo.item.detail")
A_THING_SAID = names("demo.item.detail", by="thing")


class LineIn(Schema):
    item_id: UUID | None = Field(None, json_schema_extra=A_THING)
    item: str | None = None
    dish: str | None = Field(None, json_schema_extra={NAME_OF: "item_id"})


class SaidIn(Schema):
    thing_id: UUID | None = Field(None, json_schema_extra=A_THING)
    thing: str | None = None
    note: str = ""
    lines: list[LineIn] = []


class ReadIn(Schema):
    thing_id: UUID | None = Field(None, json_schema_extra=A_THING)
    thing: str | None = Field(None, json_schema_extra=A_THING_SAID)


class ReadByItsIdIn(Schema):
    thing_id: UUID | None = Field(None, json_schema_extra=A_THING)
    thing: str | None = Field(None, json_schema_extra=A_THING)


class EntityIn(Schema):
    id: UUID | None = Field(None, json_schema_extra=A_THING)
    item: str | None = None


SAID = Operation(
    name="demo.item.said",
    kind="command",
    permission="demo.manage",
    input=SaidIn,
    output=SaidIn,
    expose_api=False,
    ai={"description": "A write that takes a demo item by the words said."},
    fn=lambda ctx, data: data,
)


def test_the_ratchet_counts_a_text_beside_its_id_its_name_of_and_the_entity_beside_the_writes_id():
    """The words beside ``<datum>_id``, a line's name of its id (``name_of``) and the write's entity beside its ``id``
    are said as said; a text that names no record (a note) is not counted."""
    entity = dataclasses.replace(SAID, name="demo.item.entity", input=EntityIn)
    assert said_as_said(SAID) == ["thing", "lines[].item", "lines[].dish"]
    assert said_as_said(entity) == ["item"]
    assert by_app([SAID, entity]) == {"demo": 4}


def test_a_text_read_by_its_mark_is_said_as_found_only_when_its_write_checks_it():
    """Marked by what was said, the card reads it as the write will find it; on the write's own data the write must also
    check it with that read, so a name several records fit draws no card. A mark that reads the record by another datum
    (its id) does not read what was said."""
    marked = dataclasses.replace(SAID, name="demo.item.marked", input=ReadIn)
    checked = dataclasses.replace(marked, name="demo.item.checked", ai={**SAID.ai, "check": "demo.item.detail"})
    other_check = dataclasses.replace(marked, name="demo.item.other", ai={**SAID.ai, "check": "demo.item.list"})
    by_its_id = dataclasses.replace(checked, name="demo.item.by_id", input=ReadByItsIdIn)
    assert said_as_said(marked) == ["thing"]
    assert said_as_said(other_check) == ["thing"]
    assert said_as_said(by_its_id) == ["thing"]
    assert said_as_said(checked) == []
