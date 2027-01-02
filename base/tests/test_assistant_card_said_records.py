"""The card of a write that takes a record by the words a person said says the record it found, never only the words
(BASE-F97). A ticket said «ZZA-Barra» showed «Ticket: ZZA-Barra» and the yes deleted «ZZA-Barra a mano · #0023»:
the card has to read that datum as the write will find it (``names(<read>, by=<the datum>)``) and, when the datum is
the write's own, the write checks it with that read before any card (``"check": <read>``), so a name several records
fit, or none, draws no card and the model asks which one (hub#1217, hub#1218, hub#1219, hub#3355).

A text of a write takes a record by words when:

- its object also takes that record by its id: ``<datum>_id`` beside it, the id it says it is the name of
  (``name_of``), or the write's own ``id`` when the text is named as the write's entity or as the entity that id names
  (a menu said by its name beside the menu's ``id``; a conversation beside the ``id`` of a conversation when the write
  sends a message);
- its name is one a write already takes a record by, on its own or at the end of its name (``station``,
  ``kitchen_printer``): one text that takes the id or the name, or the name alone;
- or it tells the model it stands for the record when its id is not known.

What a person writes for a new record, a code or a free text is no record, and a card whose own summary names the
record found does not say the words (``NOT_COUNTED``, each with why); neither are a person's own words
(``own_words``) nor the key a write makes up for its record (``attempt_key``). A text that names a record by a word no write has used yet, and does not say it stands for the id, is
not seen by its shape: the review sees it.

``assistant_said_as_said_known.json`` lists, by tool and by path, the ones whose card still says the words (hub#3364):
the list only shrinks (``tests/test_guardrails_assistant_said_as_said.py``), and a fixed one leaves it.
"""

import dataclasses
import json
import re
from functools import cache
from pathlib import Path
from uuid import UUID

from live import assistant as shared
from live.assistant import NAME_OF, OWN_WORDS, REFERS
from live.operations import Operation, registry
from ninja import Field, Schema

from base.cards import check_of
from base.schemas.assistant import names
from base.tests.card_values import is_attempt_key, writes

KNOWN_FILE = Path(__file__).with_name("assistant_said_as_said_known.json")

#: The texts a rule above would count whose card does not say the words for a record, by tool and path, and why.
NOT_COUNTED = {
    "agent.assignment.assign:app": "the id of an app the agent works in, a code its card says by the app's name",
    "agent.assignment.unassign:app": "the id of an app the agent works in, a code its card says by the app's name",
    "base.file.create_folder:parent": "a path of the business's files, looked up before the card by its own check",
    "base.record_field.create:entity": "the kind of record a field is of, a code its card says by the kind's name",
    "cash_register.movement.add:app": "the registry name of the app that records the line, a code",
    "combo.combo.renew:courses[].group": "the card's own summary names each course the menu has by that name",
    "expense.expense.update:number": "the supplier's invoice number, as the invoice writes it",
    "inventory.stock.receive:reference": "the delivery note's number",
    "printing.job.create:source_app": "the registry name of the app that asks for the print, a code",
    "printing.job.create:source_ref": "the number of the document printed, as a person reads it",
    "table.table.create:number": "the new table's own number",
    "table.table.update:number": "the table's new number",
    "verifactu.chain.recover_manual:invoice_number": "the number of the invoice whose record is written back",
}

#: How a text that takes a record by words tells the model so: it is the record when its id is not known.
ID_NOT_KNOWN = re.compile(r"\bids?\b[^.]*\bnot known|\bwhen (?:neither|no) (?:its|their|the) id", re.IGNORECASE)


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
    """Whether a datum is a text the card may say as sent: no moment, value of a list, person's own words nor the key a
    write makes up for its record (``attempt_key``), which the card leaves out."""
    kind = prop.get("type") == "string" and "format" not in prop and "enum" not in prop
    return kind and OWN_WORDS not in prop and not is_attempt_key(prop)


def _is_record(prop: dict | None) -> bool:
    return prop is not None and (REFERS in prop or prop.get("format") == "uuid")


def _texts(op: Operation) -> list[tuple[str, str, dict, dict]]:
    """Each text of ``op``'s input at any depth: the path of its object, its name, its schema and the data beside it."""
    schema = op.input.model_json_schema()
    defs = schema.get("$defs", {})
    found = []
    for path, props in _objects(schema, defs):
        beside = {name: shared.resolved(prop, defs) for name, prop in props.items()}
        found += [(path, name, prop, beside) for name, prop in beside.items() if _is_text(prop)]
    return found


def _named_by_its_id(prop: dict | None) -> str | None:
    """The entity of the record an id names by its mark («station» for ``kitchen.station.get``), or ``None``."""
    mark = shared.refers_of(prop or {})
    return mark["read"].split(".")[1] if mark else None


def _by_its_shape(op: Operation, name: str, prop: dict, beside: dict) -> bool:
    """Whether the object of the text ``name`` also takes the record it names by its id."""
    if _is_record(beside.get(f"{name}_id")):
        return True
    if isinstance(prop.get(NAME_OF), str) and _is_record(beside.get(prop[NAME_OF])):
        return True
    return _is_record(beside.get("id")) and name in {op.name.split(".")[1], _named_by_its_id(beside.get("id"))}


def _read_by_itself(name: str, prop: dict) -> bool:
    mark = shared.refers_of(prop)
    return mark is not None and mark.get("by") == name


def record_words(operations) -> frozenset[str]:
    """The names ``operations`` take a record by words with: a text by its shape, or one its card reads by itself."""
    return frozenset(
        name
        for op in operations
        for _, name, prop, beside in _texts(op)
        if _by_its_shape(op, name, prop, beside) or _read_by_itself(name, prop)
    )


@cache
def _entities() -> frozenset[str]:
    return frozenset(name.split(".")[1] for name in registry)


def _names_a_record(op: Operation, name: str, prop: dict, beside: dict, words: frozenset[str]) -> bool:
    """Whether the text ``name`` takes a record by words: by its shape, by a word a write takes a record by (on its own,
    or at the end of its name when that word is an entity of the Hub), or because it says it stands for the id."""
    if _by_its_shape(op, name, prop, beside) or name in words:
        return True
    end = name.rsplit("_", 1)[-1]
    if end != name and end in words and end in _entities():
        return True
    return bool(ID_NOT_KNOWN.search(prop.get("description") or ""))


def _said_as_found(path: str, name: str, prop: dict, checks: set[str]) -> bool:
    """Whether the card reads the text ``name`` as the write will find it: marked by what was said, and, on the write's
    own data (no ``path``), checked by the write with that same read."""
    mark = shared.refers_of(prop)
    if mark is None or mark.get("by") != name:
        return False
    return bool(path) or mark["read"] in checks


def said_as_said(op: Operation, words: frozenset[str] = frozenset()) -> list[str]:
    """The texts of ``op``'s input, at any depth, that take a record by words (``words``: the names writes take one by)
    and that its card does not read as the write will find it: no ``refers`` mark read by that text itself, or, on the
    write's own data, a write that does not check it with that read before its card."""
    declared = check_of(op)
    checks = {declared} if isinstance(declared, str) else set(declared or ())
    found = []
    for path, name, prop, beside in _texts(op):
        full = f"{path}.{name}" if path else name
        if f"{op.name}:{full}" in NOT_COUNTED or not _names_a_record(op, name, prop, beside, words):
            continue
        if not _said_as_found(path, name, prop, checks):
            found.append(full)
    return found


def said_by_tool(operations) -> dict[str, list[str]]:
    """What ``said_as_said`` finds in each of ``operations``, by tool, with the words they all take a record by."""
    operations = list(operations)
    words = record_words(operations)
    found = {op.name: said_as_said(op, words) for op in operations}
    return {tool: paths for tool, paths in sorted(found.items()) if paths}


def test_every_record_a_write_takes_by_words_is_said_as_found_but_the_known_ones():
    """A new text that takes a record by words and whose card says only the words fails here, and so does a fixed one
    still listed: each tool and path apart, so a new one and a fixed one never make up for each other."""
    assert said_by_tool(writes()) == json.loads(KNOWN_FILE.read_text())


def test_every_text_not_counted_is_one_a_rule_would_count():
    """An entry of ``NOT_COUNTED`` names a text of a write that a rule would take for a record, or it goes."""
    operations = writes()
    words = record_words(operations)
    counted = {
        f"{op.name}:{f'{path}.{name}' if path else name}"
        for op in operations
        for path, name, prop, beside in _texts(op)
        if _names_a_record(op, name, prop, beside, words)
    }
    assert set(NOT_COUNTED) <= counted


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


class WordsIn(Schema):
    station: str | None = None
    back_station: str | None = None
    place: str | None = Field(None, description="The station's name, when its id is not known.")
    customer: str = Field("", json_schema_extra={OWN_WORDS: True})
    note: str = ""


class FolderIn(Schema):
    parent_id: UUID | None = Field(None, json_schema_extra=A_THING)
    parent: str = ""


class KeyIn(Schema):
    station: str = Field(json_schema_extra={"attempt_key": True})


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
    are said as said; a text that names no record (a note) is not counted. Each tool apart, by path."""
    entity = dataclasses.replace(SAID, name="demo.item.entity", input=EntityIn)
    assert said_as_said(SAID) == ["thing", "lines[].item", "lines[].dish"]
    assert said_as_said(entity) == ["item"]
    assert said_by_tool([SAID, entity]) == {"demo.item.entity": ["item"], "demo.item.said": said_as_said(SAID)}


def test_the_ratchet_counts_a_text_beside_an_id_named_as_the_entity_that_id_names():
    """A message sent to a conversation said by words: the text is named as the record the write's ``id`` names, not
    as the write's own entity."""
    sent = dataclasses.replace(SAID, name="demo.line.send", input=EntityIn)
    assert said_as_said(sent) == ["item"]


def test_the_ratchet_counts_the_words_a_write_takes_a_record_by_wherever_they_come():
    """One text that takes the id or the name, or the name alone, with no id beside it: by a word a write takes a record
    by (``station``), at the end of its name when that word is an entity of the Hub (``back_station``), or because it
    says it stands for the id (``place``); never the person's own words, nor a text that names no record."""
    alone = dataclasses.replace(SAID, name="demo.item.alone", input=WordsIn)
    assert record_words([SAID]) == {"thing", "item", "dish"}
    assert said_as_said(alone, frozenset({"station", "customer"})) == ["station", "back_station", "place"]
    assert said_as_said(alone) == ["place"]


def test_a_free_text_is_not_counted_though_its_shape_says_a_record():
    """A path of the business's files beside a folder's id is what a person writes for a new folder."""
    folder = dataclasses.replace(SAID, name="base.file.create_folder", input=FolderIn)
    named = dataclasses.replace(folder, name="demo.folder.create")
    assert (said_as_said(folder), said_as_said(named)) == ([], ["parent"])


def test_an_attempt_key_is_not_counted_though_a_write_takes_a_record_by_its_name():
    """The key a write makes up for the record it makes (a table set aside by hand) is left out of its card: another
    write takes that record back by it, but the key says no record of its own."""
    keyed = dataclasses.replace(SAID, name="demo.item.keyed", input=KeyIn)
    assert said_as_said(keyed, frozenset({"station"})) == []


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
