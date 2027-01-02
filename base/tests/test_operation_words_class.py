"""Every datum of every write a page sends, as the card of the assistant of the browser says it (``base.operation.words``),
at any depth: by its name in the person's language, a value of a closed list by the name its screen gives it, and never
a datum of the system. A new datum that breaks one of them fails here, not in front of a person."""

import json
import re
from functools import cache
from pathlib import Path

import pytest
from django.apps import apps
from django.conf import settings
from django.utils import translation
from live import assistant as shared
from live.operations import Operation, registry
from ninja import Field, Schema

from base.assistant.screen_words import closed_codes
from base.assistant.tools import NOT_FROM_CHAT
from base.operation_words import MAX_DEPTH, answer_names, datum_words
from base.schemas.assistant import SYSTEM_DATUM
from base.weekdays import numbering
from base.tests.po import po_entries

ROUTES = Path(settings.BASE_DIR) / "frontend" / "generated" / "operations.json"

#: A datum that carries the version of the record the page read, so a newer one refuses the write: its name says it.
VERSION_CHECK = re.compile(r"(?:^|_)version$")


def page_writes() -> list[Operation]:
    """The writes a page sends, which the assistant of the browser sends too: the SPA's op → route map names each."""
    sent = json.loads(ROUTES.read_text(encoding="utf-8"))
    return [op for name, op in sorted(registry.items()) if op.kind == "command" and name in sent]


@cache
def spanish_catalog() -> dict[str, str]:
    """Each English text of the Spanish catalogues of the Hub's own apps and of live with its Spanish."""
    ours = Path(settings.BASE_DIR).resolve()
    paths = [Path(config.path).resolve() for config in apps.get_app_configs()]
    roots = [path for path in paths if path.is_relative_to(ours) and "site-packages" not in path.parts]
    found: dict[str, str] = {}
    for po in (root / "locale" / "es" / "LC_MESSAGES" / "django.po" for root in roots):
        if po.exists():
            found |= {key: text for key, (text, fuzzy) in po_entries(po).items() if isinstance(key, str) and text and not fuzzy}
    return found


def _lower_first(text: str) -> str:
    return text[:1].lower() + text[1:]


def translated(english: str, spanish: str) -> bool:
    """Whether a label is said in Spanish: it changes, or a catalogue writes it the same (a model's «color», «Total»)."""
    catalog = spanish_catalog()
    return (
        english != spanish
        or catalog.get(english) == spanish
        or catalog.get(_lower_first(english)) == _lower_first(spanish)
    )


def shown(fields: dict, path: str = ""):
    """The path and the words of each datum the card shows, at any depth: a hidden one, and what it holds, never."""
    for name, words in fields.items():
        if words["hidden"]:
            continue
        at = f"{path}.{name}" if path else name
        yield at, words
        yield from shown(words["fields"], at)


def words_in(language: str, op: Operation) -> dict:
    with translation.override(language):
        return datum_words(op, shared.input_schema(op))


def untranslated_labels(op: Operation) -> list[str]:
    english = dict(shown(words_in("en", op)))
    return [f"{op.name}:{path}" for path, words in shown(words_in("es", op)) if not translated(english[path]["label"], words["label"])]


def _branches(prop: dict, defs: dict):
    """What ``prop`` may be: each branch of its union and each item of its list, with the schema its ``$ref`` names."""
    ref = prop.get("$ref")
    if ref:
        prop = {**defs.get(ref.rsplit("/", 1)[-1], {}), **{key: value for key, value in prop.items() if key != "$ref"}}
    branches = [*prop.get("anyOf", []), *prop.get("oneOf", [])]
    if branches:
        for branch in branches:
            yield from _branches(branch, defs)
    elif isinstance(prop.get("items"), dict):
        yield from _branches(prop["items"], defs)
    else:
        yield prop


def closed_values(schema: dict, defs: dict, path: str = "", depth: int = 0):
    """The path of each datum of ``schema`` with the texts of the closed list it takes, at the depth the card says."""
    if depth > MAX_DEPTH:
        return
    for name, prop in schema.get("properties", {}).items():
        at = f"{path}.{name}" if path else name
        values: list[str] = []
        for branch in _branches(prop, defs):
            values += [value for value in (*branch.get("enum", []), branch.get("const")) if isinstance(value, str) and value]
            values += [str(day) for day in branch.get("enum", [])] if numbering(branch) else []
            yield from closed_values(branch, defs, at, depth + 1)
        if values:
            yield at, values


def unnamed_values(op: Operation) -> list[str]:
    """The values of a closed list the card would show as their code: its screen gives them no name."""
    said = dict(shown(words_in("es", op)))
    schema = shared.input_schema(op)
    return sorted(
        {
            f"{op.name}:{path}={value}"
            for path, values in closed_values(schema, schema.get("$defs", {}))
            if path in said
            for value in values
            if value not in said[path]["options"]
        }
    )


def system_data_shown(op: Operation) -> list[str]:
    """The data the card shows that carry the version of a record the page read: a code nobody can judge."""
    return [f"{op.name}:{path}" for path, _ in shown(words_in("es", op)) if VERSION_CHECK.search(path.rsplit(".", 1)[-1])]


def test_every_datum_of_every_write_a_page_sends_has_its_name_in_the_persons_language():
    """Returning a beer said «Line Id: Caña de cerveza» and «Payment Id: Efectivo», a waiter's day off «Is Working: No»,
    and the drafts of the email inbox «Id»: the datum inside a list or another datum, or the one pydantic or Django
    named from the code, went with its English name."""
    writes = page_writes()
    assert len(writes) > 400
    assert [found for op in writes for found in untranslated_labels(op)] == []


#: The values the card still says by their code because the code that would name them is VeriFactu's, which is changed
#: only beside the person who validated it with the AEAT: an identity document, «dni» or «nie». Only ever shrinks.
UNNAMED_IN_FISCAL_CODE = {
    "verifactu.representation.submit:signer_document_type=dni",
    "verifactu.representation.submit:signer_document_type=nie",
}


def test_every_value_of_a_closed_list_is_said_by_the_name_its_screen_gives_it():
    """A new automation said «Kind: event» and its steps «Kind: command»: what the editor says «Something happens» and
    «Do something» went as its code."""
    assert {found for op in page_writes() for found in unnamed_values(op)} == UNNAMED_IN_FISCAL_CODE


def test_no_card_shows_the_version_of_the_record_the_page_read():
    """Charging a table said «Versión de la cuenta: 4»: the version the screen read so that a newer one refuses the
    charge is a datum of the system, like the key of an attempt, and the card leaves it out."""
    assert [found for op in page_writes() for found in system_data_shown(op)] == []


#: A whole number that says it counts the days of the week from Monday, in the words of its description.
COUNTS_THE_DAYS = re.compile(r"\b[01]\s*=?\s*Monday\b", re.IGNORECASE)


def routed_operations() -> list[Operation]:
    sent = json.loads(ROUTES.read_text(encoding="utf-8"))
    return [op for name, op in sorted(registry.items()) if name in sent]


def days_by_number(schema: dict, defs: dict, path: str = "", depth: int = 0):
    """The path of each whole number of ``schema`` that says it is a day of the week and is not declared as one."""
    if depth > MAX_DEPTH * 2:
        return
    for name, prop in schema.get("properties", {}).items():
        at = f"{path}.{name}" if path else name
        for branch in _branches(prop, defs):
            said = prop.get("description") or branch.get("description") or ""
            if branch.get("type") == "integer" and COUNTS_THE_DAYS.search(said) and not numbering(branch):
                yield at
            yield from days_by_number(branch, defs, at, depth + 1)


def test_every_day_of_the_week_the_api_takes_or_answers_is_declared_as_one():
    """A weekly automation said «Día de la semana: 0»: its day was a bare number, which neither the card nor the answers
    the assistant reads can name. Declared as ``Weekday`` (or ``IsoWeekday``), both say «Lunes»."""
    found = [
        f"{op.name}:{side}:{path}"
        for op in routed_operations()
        for side, schema in (("in", shared.input_schema(op)), ("out", shared.output_schema(op)))
        for path in days_by_number(schema, schema.get("$defs", {}))
    ]
    assert found == []


#: The codes the assistant of the browser still reads as they are, by operation and by path, because no screen names
#: them yet: those of the server's assistant (``assistant_closed_lists_known.json``, fiscal for the most part) and those
#: of the reads only the browser's may call. Only ever shrink: naming a code takes it off.
KNOWN_UNNAMED = {
    **json.loads(Path(__file__).with_name("assistant_closed_lists_known.json").read_text(encoding="utf-8"))["unnamed"],
    **json.loads(Path(__file__).with_name("browser_closed_lists_known.json").read_text(encoding="utf-8")),
}


def browser_operations() -> list[Operation]:
    """What the assistant of the browser may call: the operations with a route but those never done from the chat."""
    return [op for op in routed_operations() if op.name not in NOT_FROM_CHAT]


def unnamed_in_answers(operations) -> dict[str, dict[str, list[str]]]:
    """The codes of the closed lists ``operations`` answer that the assistant of the browser reads as they are, by
    operation and by path: ``answer_names`` has no name for them, nor do their screens one that is only their code
    with other capitals."""
    found: dict[str, dict[str, list[str]]] = {}
    for op in operations:
        names = answer_names(op)
        for at, prop in shared.schema_data(shared.output_schema(op)):
            codes = () if numbering(prop) else closed_codes(op, at.name, at.mark, prop) or ()
            said = names.get(at.path.replace("[]", ""), {})
            left = {str(code) for code in codes if str(code) not in said and not _only_capitals(op, at, code)}
            if left:
                at_path = found.setdefault(op.name, {})
                at_path[at.path] = sorted(left | set(at_path.get(at.path, ())))
    return dict(sorted(found.items()))


def _only_capitals(op: Operation, at, code) -> bool:
    said = shared.screen_name(op, at.name, at.mark, code)
    return said is not None and said.casefold() == str(code).casefold()


def test_every_code_an_answer_carries_reaches_the_assistant_of_the_browser_by_its_name_but_the_known_ones():
    """The assistant of the browser said «la etapa «lead» y origen «walk-in»» of a customer the list calls «Contacto»: it
    read the answer as the API writes it. A new closed list its screens do not name fails here."""
    assert unnamed_in_answers(browser_operations()) == dict(sorted(KNOWN_UNNAMED.items()))


class LineIn(Schema):
    line_id: str
    weekday: int = Field(0, description="0 = Monday … 6 = Sunday.")
    order_version: int = Field(1, json_schema_extra=SYSTEM_DATUM)
    trigger_code: str = Field("event", json_schema_extra={"enum": ["event"]})


class RefundIn(Schema):
    lines: list[LineIn]
    version: int = 1


@pytest.fixture
def refund() -> Operation:
    return Operation(
        name="demo.item.refund",
        kind="command",
        permission="demo.manage",
        input=RefundIn,
        output=RefundIn,
        expose_api=False,
        ai={},
        fn=lambda ctx, data: data,
    )


def test_the_checks_find_an_untranslated_name_an_unnamed_value_and_a_version_inside_a_list(refund):
    """The name pydantic makes up, a code of a closed list and a version not marked are found at any depth; a marked
    one is left out with what it holds."""
    assert untranslated_labels(refund) == [
        "demo.item.refund:lines.line_id", "demo.item.refund:lines.weekday", "demo.item.refund:lines.trigger_code", "demo.item.refund:version"
    ]
    assert unnamed_values(refund) == ["demo.item.refund:lines.trigger_code=event"]
    assert system_data_shown(refund) == ["demo.item.refund:version"]
    schema = shared.input_schema(refund)
    assert list(days_by_number(schema, schema.get("$defs", {}))) == ["lines.weekday"]
    assert unnamed_in_answers([refund]) == {"demo.item.refund": {"lines[].trigger_code": ["event"]}}


def test_a_label_said_the_same_in_both_languages_counts_only_when_a_catalogue_says_so():
    assert translated("Total", "Total")
    assert translated("Price", "Precio")
    assert not translated("Line Id", "Line Id")
