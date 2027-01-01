"""Every write of every app, on its card: an amount as money however the model writes it, never an id of ours, every
datum by its name in the person's language, a value that means there is no limit said so, a price by weight with its
unit and a colour beside its swatch. A new tool that breaks one of them fails here, not in front of a person."""

import json
import re
from pathlib import Path

import pytest
from django.utils import translation
from live import assistant as shared
from live.assistant import generated_title, own_title, preview_of, refers_of, verbose_name
from live.operations import Operation, registry
from ninja import Field, Schema
from pydantic import ValidationError

from base import cards
from base.schemas.assistant import names
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests import card_values
from base.tests.card_values import writes

__all__ = ["in_business_a"]

AN_ID = "0190f5a8-7b1c-7d2e-8f3a-4b5c6d7e8f90"
ID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")

#: A text that says it carries the id of a record of ours, though its schema does not declare one (``format: uuid``).
SAYS_AN_ID = re.compile(r"^(?:the |its )?id of\b|\bby (?:its )?id\b|\bits id or\b", re.IGNORECASE)

#: A whole number whose description says one of its values means there is no limit («0 = no ceiling», «100 = no cap»).
NO_LIMIT_WORDS = re.compile(r"\b(\d+)\s*(?:=|means)\s*(?:no (?:limit|ceiling|cap)|unlimited)\b", re.IGNORECASE)

#: The datum that names the unit a price is for, beside it.
PRICING_UNIT = "pricing_unit"

#: The data the screen names itself in the person's language (``FIELDS`` of the card in @erplora/ui): its label from
#: the server is never shown.
_UI_CARD = Path(__file__).resolve().parents[2] / "packages/ui/src/components/Assistant/card.ts"


def named_by_the_screen() -> set[str]:
    source = _UI_CARD.read_text(encoding="utf-8")
    listed = re.search(r"const FIELDS = \[(.*?)\];", source, re.DOTALL)
    assert listed is not None, "the card of @erplora/ui no longer lists the data it names itself"
    return set(re.findall(r"'([a-z_]+)'", listed.group(1)))


def schema_of(op: Operation) -> tuple[dict, dict]:
    schema = shared.input_schema(op)
    return schema.get("properties", {}), schema.get("$defs", {})


#: How a model writes a moment of each kind.
MOMENT_SAMPLES = {"date": "2026-11-26", "time": "10:00", "date-time": "2026-11-26T10:00:00+01:00"}


def sample(prop: dict, defs: dict, depth: int = 0):
    """A value of ``prop`` as a model would send it: our ids where it takes one, the figures of an amount as a text."""
    prop = shared.resolved(prop, defs)
    kind = prop.get("type")
    if depth > 6 or "const" in prop or "enum" in prop:
        return prop.get("const", (prop.get("enum") or [None])[0])
    if kind == "array":
        items = prop.get("items")
        return [sample(items if isinstance(items, dict) else {}, defs, depth + 1)]
    if kind == "object" or "properties" in prop:
        return {key: sample(inner, defs, depth + 1) for key, inner in prop.get("properties", {}).items()}
    return scalar(prop, kind)


def scalar(prop: dict, kind: str | None):
    form = prop.get("format")
    if form == "uuid" or (kind == "string" and SAYS_AN_ID.search(str(prop.get("description", "")))):
        return AN_ID
    if form in MOMENT_SAMPLES:
        return MOMENT_SAMPLES[form]
    if kind == "integer":
        return "300" if shared.is_money(prop) else max(prop.get("minimum", 1), 1)
    return {"number": 1, "boolean": True}.get(kind or "", "Texto")


def card_of(op: Operation, arguments: dict, language: str = "es") -> dict:
    return cards.card(op, arguments, language)


# ── An amount, never in cents ─────────────────────────────────────────────────────────────────────────────────────────


def refuses(op: Operation, name: str, sent) -> bool:
    """Whether the write ``op`` refuses ``sent`` as its datum ``name`` (a strict amount takes no text): then no card is
    drawn, and the model is told which datum to correct."""
    try:
        op.input.model_validate({name: sent})
    except ValidationError as error:
        return any(tuple(each["loc"][:1]) == (name,) for each in error.errors())
    return False


def amounts_said_as_sent(op: Operation) -> list[str]:
    """The amounts of ``op`` its card paints as sent when the model writes them as a text or with decimals, and the
    write takes them."""
    props, defs = schema_of(op)
    found = []
    for name, prop in props.items():
        if not (shared.is_money(shared.resolved(prop, defs)) and shared.resolved(prop, defs).get("type") == "integer"):
            continue
        for sent in ("300", 300.0):
            if refuses(op, name, sent):
                continue
            field = next(field for field in card_of(op, {name: sent})["fields"] if field["name"] == name)
            if field["kind"] != "money":
                found.append(f"{op.name}:{name}={sent!r}")
    return found


@HUB_DB
def test_every_amount_a_write_sends_is_said_as_money_however_the_model_writes_it():
    """A supplement of 3 € reached a card as «300»: the model wrote the figure as a text and the card painted it as
    sent. Every amount of every write is painted as the write takes it."""
    assert [found for op in writes() for found in amounts_said_as_sent(op)] == []


# ── Never an id of ours ──────────────────────────────────────────────────────────────────────────────────────────────


def ids_shown(op: Operation) -> list[str]:
    props, defs = schema_of(op)
    arguments = {name: sample(prop, defs) for name, prop in props.items()}
    return [f"{op.name}:{field['name']}" for field in card_of(op, arguments)["fields"] if ID.search(json.dumps(field))]


@HUB_DB
def test_no_write_shows_an_id_of_ours_on_its_card():
    """A record is said by its name or not at all; a text that carries the id of one says so in its description, and
    its card leaves it out like any other id."""
    assert [found for op in writes() for found in ids_shown(op)] == []


# ── Never a key the caller made up ───────────────────────────────────────────────────────────────────────────────────


def data_of(op: Operation):
    """Each datum of ``op``'s input at any depth: its name and its schema."""
    props, defs = schema_of(op)
    pending = list(props.items())
    while pending:
        name, prop = pending.pop()
        datum = shared.resolved(prop, defs)
        yield name, datum
        items = datum.get("items")
        pending += [(name, items)] if isinstance(items, dict) else []
        pending += list(datum.get("properties", {}).items())


def keys_said_as_sent(operations) -> list[str]:
    """The data of a write that take, by its name, the key another write of its app makes up for a record (``attempt_key``)
    and that name that record by no read (``refers``): the card shows the key as sent, a code nobody can judge."""
    keys: dict[str, set[str]] = {}
    for op in operations:
        keys.setdefault(op.app_label, set()).update(name for name, datum in data_of(op) if datum.get("attempt_key"))
    return [
        f"{op.name}:{name}"
        for op in operations
        for name, datum in data_of(op)
        if name in keys[op.app_label] and not datum.get("attempt_key") and refers_of(datum) is None
    ]


def test_a_record_taken_by_the_key_another_write_made_up_is_named_by_a_read():
    """Releasing a table set aside reached the card as «Liberar en Mesas: Origen: A mano · Referencia:
    hold-Z2-ZZQA-2026-12-24-0330»: the card of setting it aside leaves that key out, but the release took it back
    unmarked and painted it as sent, saying nothing of which table, for whom or when. It is no id, so the check above
    let it through."""
    assert keys_said_as_sent(writes()) == []


class MadeUpIn(Schema):
    note: str
    ref: str = Field(json_schema_extra={"attempt_key": True})


class TakenBackIn(Schema):
    ref: str


class NamedBackIn(Schema):
    ref: str = Field(json_schema_extra=names("demo.item.get", by="ref"))


class InALineIn(Schema):
    lines: list[TakenBackIn]


def test_the_check_finds_a_made_up_key_taken_back_by_its_name_and_never_named():
    def write(action: str, schema: type[Schema], app: str = "demo") -> Operation:
        return Operation(
            name=f"{app}.item.{action}",
            kind="command",
            permission="demo.manage",
            input=schema,
            output=schema,
            expose_api=False,
            ai={},
            fn=lambda ctx, data: data,
        )

    found = keys_said_as_sent(
        [
            write("make", MadeUpIn),
            write("drop", TakenBackIn),
            write("rename", NamedBackIn),
            write("fill", InALineIn),
            write("drop", TakenBackIn, app="other"),
        ]
    )
    assert sorted(found) == ["demo.item.drop:ref", "demo.item.fill:ref"]


# ── Every datum by its name ──────────────────────────────────────────────────────────────────────────────────────────


def unnamed(op: Operation, screen_names: set[str]) -> list[str]:
    """The data of ``op`` its card names, in Spanish, by a name made up from the code's (pydantic's title of the datum,
    which no catalog translates): ones the screen names itself aside."""
    props, defs = schema_of(op)
    entity = op.name.split(".")[1]
    found = []
    with translation.override("es"):
        for name, prop in props.items():
            title = prop.get("title")
            made_up = title in (None, generated_title(name))
            if name in screen_names or own_title(name, title) is not None or verbose_name(op.app_label, entity, name):
                continue
            if made_up and translation.gettext(generated_title(name)) == generated_title(name):
                found.append(f"{op.name}:{name}")
    return found


@HUB_DB
def test_every_datum_on_a_card_has_its_name_in_the_persons_language():
    screen_names = named_by_the_screen()
    assert [found for op in writes() for found in unnamed(op, screen_names)] == []


# ── What a figure means ──────────────────────────────────────────────────────────────────────────────────────────────


def unmarked_no_limit(op: Operation) -> list[str]:
    props, defs = schema_of(op)
    found = []
    for name, prop in props.items():
        said = NO_LIMIT_WORDS.search(str(prop.get("description", "")))
        if said and shared.resolved(prop, defs).get("no_limit") != int(said.group(1)):
            found.append(f"{op.name}:{name}")
    return found


@HUB_DB
def test_every_value_that_means_no_limit_says_so_on_its_card():
    """A maximum of 0 that means no limit reached the card as «0»: whatever its description says a value means, its
    schema declares it (``no_limit``), and the card says «No limit» for it."""
    assert [found for op in writes() for found in unmarked_no_limit(op)] == []


def unmarked_per_unit(op: Operation) -> list[str]:
    props, defs = schema_of(op)
    if PRICING_UNIT not in props:
        return []
    return [
        f"{op.name}:{name}"
        for name, prop in props.items()
        if shared.is_money(shared.resolved(prop, defs)) and "per_unit" not in shared.resolved(prop, defs)
    ]


@HUB_DB
def test_every_price_beside_its_unit_of_sale_says_it():
    """Prawns at 45 € the kilo reached the card as «Precio: 45,00 €»: a price beside the unit it is for declares so
    (``per_unit``), and the card says «Precio por kg»."""
    assert [found for op in writes() for found in unmarked_per_unit(op)] == []


def per_unit_unread(op: Operation) -> list[str]:
    """The prices of ``op`` for a unit whose data all default to nothing (a change keeps the record's) and whose mark
    names no read of that record."""
    props, defs = schema_of(op)
    found = []
    for name, prop in props.items():
        per = shared.resolved(prop, defs).get("per_unit")
        units = [props.get(datum, {}) for datum in (*per["units"], per["quantity"]) if datum] if per else []
        if units and all(unit.get("default", None) is None for unit in units) and not per.get("read"):
            found.append(f"{op.name}:{name}")
    return found


@HUB_DB
def test_every_new_price_alone_says_the_unit_its_record_has():
    """A new price alone of prawns sold by the kilo reached the card as «Precio: 50,00 €»: a change that keeps the
    units of its record when it does not send them declares the read that answers them (``per_unit(read=…)``), and the
    card says «Precio por kg»."""
    assert [found for op in writes() for found in per_unit_unread(op)] == []


#: A whole number whose description says what one of its figures stands for, in words («1 = Monday … 7 = Sunday»,
#: «0: «No tip»», «0 = no limit»); never a figure that converts into another («1250 = 12.50»).
FIGURE_WORDS = re.compile(r"(?<![\w.,])(\d+)\s*[=:]\s*(?=[«\"A-Za-z])")


def figures_said_as_figures(op: Operation) -> list[str]:
    """The figures of ``op``'s whole numbers whose description says what they stand for and its card paints as the
    figure."""
    props, defs = schema_of(op)
    found = []
    for name, prop in props.items():
        datum = shared.resolved(prop, defs)
        if "integer" not in {branch.get("type") for branch in datum.get("anyOf") or [datum]}:
            continue
        for figure in {int(said) for said in FIGURE_WORDS.findall(str(datum.get("description", "")))}:
            shown = [field for field in cards.card(op, {name: figure}, "es")["fields"] if field["name"] == name]
            if shown and shown[0]["kind"] != "empty" and shown[0]["value"] == figure:
                found.append(f"{op.name}:{name}={figure}")
    return found


@HUB_DB
def test_every_figure_that_stands_for_a_word_is_said_by_it():
    """The day the week starts on reached the card as «La semana empieza: 1», the suggestion that comes chosen as
    «Sugerencia marcada: 1»: a figure whose description says what it stands for is said so on the card (a day by its
    name, the option by the name its screen gives it, «No limit»), or left out when it stands for nothing said."""
    assert [found for op in writes() for found in figures_said_as_figures(op)] == []


@pytest.mark.parametrize(
    ("description", "figures"),
    [
        ("The day the week's table starts on: 1 = Monday … 7 = Sunday.", ["1", "7"]),
        ("Which suggestion comes chosen, 1 to 3; 0: «No tip».", ["0"]),
        ("Guests expected (0 = not said).", ["0"]),
        ("Hourly rate in cents (1250 = 12.50 in euros).", []),
        ("Percent off in basis points (1050 = 10.50 %).", []),
    ],
)
def test_the_check_reads_the_figures_a_description_gives_words_to(description, figures):
    assert FIGURE_WORDS.findall(description) == figures


#: A text that takes a colour as ``#RRGGBB``: its pattern says six hexadecimal digits, or its description says so.
COLOUR_PATTERN = re.compile(r"\[(?:0-9A-Fa-f|0-9a-fA-F|A-Fa-f0-9|a-fA-F0-9)\]\{6\}")
COLOUR_WORDS = re.compile(r"#RRGGBB", re.IGNORECASE)


def unmarked_colours(op: Operation) -> list[str]:
    props, defs = schema_of(op)
    found = []
    for name, prop in props.items():
        datum = shared.resolved(prop, defs)
        takes_one = COLOUR_PATTERN.search(str(datum.get("pattern", ""))) or COLOUR_WORDS.search(str(datum.get("description", "")))
        if takes_one and datum.get("colour") is not True:
            found.append(f"{op.name}:{name}")
    return found


def test_every_colour_a_write_takes_is_painted_beside_its_swatch():
    """A professional's colour in the agenda reached the card as «Color: #800080»: a datum that takes a colour as
    ``#RRGGBB`` declares so (``colour``), and the chat paints its swatch beside the code, as its form does."""
    found = [found for op in writes() for found in unmarked_colours(op)]
    assert found == []
    assert len([op for op in writes() if "color" in schema_of(op)[0]]) > 10  # positive control: colours are there


@pytest.mark.parametrize(
    ("description", "value"),
    [("0 = no ceiling", 0), ("Maximum picks; 0 means no limit.", 0), ("100 = no cap.", 100), ("0 = none", None)],
)
def test_the_check_reads_what_a_value_means_from_its_description(description, value):
    said = NO_LIMIT_WORDS.search(description)
    assert (int(said.group(1)) if said else None) == value


# ── A figure with decimals, as the person's language writes it ───────────────────────────────────────────────────────


def takes_a_fraction(prop: dict, defs: dict) -> bool:
    """Whether a datum takes a number that may carry decimals (a quantity, a percentage, a coordinate)."""
    prop = shared.resolved(prop, defs)
    branches = [shared.resolved(branch, defs) for branch in (*prop.get("anyOf", []), *prop.get("oneOf", []))]
    return any(branch.get("type") == "number" for branch in branches or [prop])


def fractions_as_sent(op: Operation) -> list[str]:
    """The figures with decimals of ``op`` its card writes with the point of English to a person who reads Spanish, or
    with no name before them."""
    props, defs = schema_of(op)
    found = []
    for name, prop in props.items():
        if not takes_a_fraction(prop, defs) or refuses(op, name, "5.2"):
            continue
        for language, written in (("es", "5,2"), ("en", "5.2")):
            card = cards.card(op, {name: "5.2"}, language, card_values.ctx(language=language))
            field = next((field for field in card["fields"] if field["name"] == name), None)
            if field is not None and (field["value"], field.get("choice")) != (written, True):
                found.append(f"{op.name}:{name}:{language}")
    return found


@HUB_DB
def test_every_figure_with_decimals_is_written_as_the_persons_language_writes_it():
    """An equivalence surcharge of 5,2 % reached the card as «Tipo (%): 5.2»: every figure with decimals of every write
    is written as the screens write it in the person's language, and named even when it goes first."""
    assert [found for op in writes() for found in fractions_as_sent(op)] == []


# ── A list by what it carries ────────────────────────────────────────────────────────────────────────────────────────


def by_name(prop: dict) -> bool:
    """Whether a datum of a line is one a model sends when it names things by their names: a record by the words the
    write finds it by (``as_said``), not by its id or its key — the card names those by reading them —, nor a yes or no,
    a list or an object inside the line, which the card counts by design (a yes or no says nothing without its name)."""
    by_words = prop.get("refers", {}).get("as_said") is True
    is_id = prop.get("format") == "uuid" or SAYS_AN_ID.search(str(prop.get("description", ""))) or "refers" in prop
    return (by_words or not is_id) and prop.get("type") not in ("boolean", "array", "object") and not prop.get("attempt_key")


def item_by_name(prop: dict, defs: dict):
    """An item of a list as a model sends it naming its records by their names: a text, or a line of what ``by_name``
    takes; ``None`` when it carries nothing of the kind."""
    prop = shared.resolved(prop, defs)
    branches = [shared.resolved(branch, defs) for branch in prop.get("oneOf", [])]
    prop = next((branch for branch in branches if "properties" in branch), prop)
    if "properties" not in prop:
        return sample(prop, defs, 1) if by_name(prop) else None
    line = {key: sample(inner, defs, 1) for key, inner in prop["properties"].items() if by_name(shared.resolved(inner, defs))}
    return line or None


def another(item):
    """A second item unlike ``item`` in its words, as two items of a list are (a list may refuse the same one twice)."""
    if isinstance(item, dict):
        return {key: another(value) for key, value in item.items()}
    return "Otro texto" if item == "Texto" else item


def lists_by_name(op: Operation):
    """Each list of ``op`` a model may send naming things by their names: its datum, two items of it and whether the
    write takes them."""
    props, defs = schema_of(op)
    for name, prop in props.items():
        if shared.resolved(prop, defs).get("type") != "array":
            continue
        item = item_by_name(shared.resolved(prop, defs).get("items") or {}, defs)
        if item is not None:
            items = [item, another(item)]
            yield name, items, not refuses(op, name, items)


def counted(op: Operation) -> list[str]:
    """The lists of ``op`` its card says as «N items» when the model names their records by their names."""
    found = []
    for name, items, taken in lists_by_name(op):
        card = cards.card(op, {name: items}, "es", card_values.ctx()) if taken else {"fields": []}
        if any(field["kind"] == "list" and not field.get("named") for field in card["fields"]):
            found.append(f"{op.name}:{name}")
    return found


@HUB_DB
def test_every_list_a_write_sends_is_said_item_by_item():
    """A menu added to a check reached the card as «Platos: 3 elementos», a bundle as «Servicios incluidos: 1
    elemento»: the person confirmed without seeing what. Every list of every write says each item it carries (its
    name, a record by its name, its figures beside them), or its app says them (a quantity tier, «10+: 5 %»)."""
    assert [found for op in writes() for found in counted(op)] == []


#: The lists the check above draws no card of: the write refuses the two items it makes up, because the data of a line
#: go together (a day with its hours, a step with its settings, a course with its dishes), or because a text is no email
#: address (the accountant's emails of Expenses), no file in base64 (an answer's of the Chat) or no list of an app (what
#: a report is opened with), or because
#: a product goes on one line of an order (a sales order's lines and the kilos of its lines sold by weight). A new one falls
#: here, never out of the check unseen.
NOT_DRAWN = {
    "chat.message.send:attachments",
    "combo.combo.renew:courses",
    "customer.customer.update:field_values",
    "expense.settings.update:send_to",
    "expense.supplier.update:field_values",
    "flow.flow.create:steps",
    "flow.flow.update:steps",
    "inventory.product.create:field_values",
    "inventory.product.update:field_values",
    "reports.report.create:sources",
    "sale.sale.refund:allocations",
    "sale.sale.refund:lines",
    "sales_order.order.create:lines",
    "sales_order.order.deliver:lines",
    "sales_order.order.deliver:weights",
    "sales_order.order.update:lines",
    "schedule.week.set_day:intervals",
    "service.service.create:field_values",
    "service.service.update:field_values",
    "schedule.week.set_days:days",
    "staff.schedule.create:days",
    "staff.schedule.update:days",
    "staff.member.create:field_values",
    "staff.member.update:field_values",
    "tax.rule.bulk_create:rules",
}


def test_the_lists_the_check_draws_no_card_of_are_listed():
    found = [f"{op.name}:{name}" for op in writes() for name, _, taken in lists_by_name(op) if not taken]
    assert sorted(found) == sorted(NOT_DRAWN)


# ── What a new record is, first ──────────────────────────────────────────────────────────────────────────────────────


def starts_with_one_of_its_kind(op: Operation) -> bool:
    """Whether the card of a write that creates a record starts with an existing record of the kind it creates: the
    line says its first datum by its value alone, and it reads as the new one («Crear en Empleados: Empleado · Nombre:
    Cajero» for a role Cajero made from Empleado)."""
    app, entity, action = op.name.split(".")
    props, defs = schema_of(op)
    first = next(iter(props.values()), None)
    if action != "create" or first is None:
        return False
    declared = refers_of(shared.resolved(first, defs)) or {}
    return str(declared.get("read", "")).split(".")[:2] == [app, entity]


@HUB_DB
def test_the_card_of_a_new_record_never_starts_with_another_of_its_kind():
    assert [op.name for op in writes() if starts_with_one_of_its_kind(op)] == []


# ── Something new, never unsaid ──────────────────────────────────────────────────────────────────────────────────────

#: The verbs that say something is made, never what.
MAKES = ("add", "create", "open")


def made_unsaid(op: Operation) -> bool:
    """Whether ``op`` makes something with no datum at all and its card shows none: «Abrir en Ventas / TPV.»."""
    if op.name.rsplit(".", 1)[1] not in MAKES:
        return False
    try:
        op.input.model_validate({})
    except ValidationError:
        return False
    return all(field["kind"] == "empty" for field in cards.card(op, {}, "es", card_values.ctx())["fields"])


@HUB_DB
def test_what_a_write_makes_is_said_when_nothing_sent_says_it():
    """«Ábreme una cuenta nueva» drew «Abrir en Ventas / TPV.»: whoever confirmed could not tell what was opened. A write
    that can make something from no data says what (``base.cards.card_order.unnamed``)."""
    # «Abrir en Caja»: the till is all that opens there.
    assert [op.name for op in writes() if made_unsaid(op)] == ["cash_register.session.open"]


# ── A list of objects, by who says its items ─────────────────────────────────────────────────────────────────────────


def _branches(prop: dict, defs: dict) -> list[dict]:
    prop = shared.resolved(prop, defs)
    union = [shared.resolved(branch, defs) for branch in (*prop.get("anyOf", []), *prop.get("oneOf", []))]
    return [branch for branch in union if branch.get("type") != "null"] or [prop]


#: The marks of a datum of a line the card says in words by itself (``live.assistant``): a record, a name a person said
#: of one, the person's own words. A value of a closed list, a moment and an amount are said by their schemas.
SAID_BY_THEIR_MARK = ("refers", "name_of", "own_words")


def in_words(prop: dict, defs: dict) -> bool:
    """Whether the card says a datum of a line in words by itself, as ``live.assistant`` says a line: a record (by its
    id or the words the write finds it by), a name or the words a person said, a moment, a value of a closed list or an
    amount; or leaves it out (an attempt key). A text as sent may be a code nobody names: the card counts its list."""
    return all(
        any(mark in branch for mark in SAID_BY_THEIR_MARK)
        or "enum" in branch
        or "const" in branch
        or shared.is_money(branch)
        or branch.get("format") in ("uuid", *MOMENT_SAMPLES)
        or branch.get("attempt_key") is True
        for branch in _branches(prop, defs)
    )


def is_figure(prop: dict, defs: dict) -> bool:
    return all(branch.get("type") in ("integer", "number") for branch in _branches(prop, defs))


def said_line(line: dict, defs: dict) -> bool:
    """Whether the card says a line of a list by itself: every datum in words or a figure beside them, one at least in
    words («Vino tinto · 6»); never a line with a yes or no, a list, an object or a text as sent, nor only figures."""
    data = list(line["properties"].values())
    words = [prop for prop in data if in_words(prop, defs)]
    return bool(words) and all(in_words(prop, defs) or is_figure(prop, defs) for prop in data)


def lists_of_objects_said_by_nobody(op: Operation) -> list[str]:
    """The lists of ``op`` whose items are objects the card cannot say by itself (``said_line``: a step with its
    settings, a payment method with its suggestions, a tier of two figures) and whose write names nobody who says them
    (``ai={"items": {"<datum>": …}}``, ``base.cards.card_items``)."""
    props, defs = schema_of(op)
    sayers = (op.ai.get("items") if isinstance(op.ai, dict) else None) or {}
    found = []
    for name, prop in props.items():
        lists = [branch for branch in _branches(prop, defs) if branch.get("type") == "array"]
        lines = [line for listed in lists for line in _branches(listed.get("items") or {}, defs) if "properties" in line]
        if lines and not callable(sayers.get(name)) and not all(said_line(line, defs) for line in lines):
            found.append(f"{op.name}:{name}")
    return found


_ROWS = "said by its card's summary: each row by the name it gives (base.cards.file_rows)"

#: The lists of objects whose write names nobody who says their items: each said by its card's own summary, or counted
#: until its app says them. A new one fails here, never in front of a person.
SAID_BY_NOBODY = {
    "combo.combo.renew:courses": "said by its card's summary: each course with what comes in, goes out and stays",
    "customer.customer.import:rows": _ROWS,
    "inventory.category.bulk_create:rows": _ROWS,
    "inventory.product.bulk_create:rows": _ROWS,
    "sale.order.add_combo_line:choices": "said by its card's summary: each dish found in the menu the line names",
    "service.service.bulk_create:services": _ROWS,
    "staff.member.bulk_create:members": _ROWS,
    "schedule.special_day.bulk_create:special_days": "said by its card's summary: each day, its name and its hours",
    "schedule.week.set_days:days": "said by its card's summary: each run of days with its hours",
    "staff.schedule.create:days": "said by its card's summary: each run of days with its hours",
    "staff.schedule.update:days": "said by its card's summary: each run of days with its hours",
}


@HUB_DB
def test_every_list_of_objects_a_write_sends_has_who_says_its_items():
    """Tips' suggestions by payment method reached the card as «Métodos: 1 elemento», an automation's steps as «Pasos: 5
    elementos»: a list whose items carry their own settings is said by its app, in the words of its screen."""
    found = [found for op in writes() for found in lists_of_objects_said_by_nobody(op)]
    assert sorted(found) == sorted(SAID_BY_NOBODY)


def counted_in_its_preview(op: Operation) -> list[str]:
    """The lists of what ``op`` will do (its preview) whose items the card cannot say: it counts them."""
    declared = preview_of(op)
    if not declared:
        return []
    schema = shared.output_schema(registry[declared["operation"]])
    props, defs = schema.get("properties", {}), schema.get("$defs", {})
    found = []
    for name in declared["fields"]:
        lists = [branch for branch in _branches(props[name], defs) if branch.get("type") == "array"]
        items = [item for listed in lists for item in _branches(listed.get("items") or {}, defs)]
        if not all(said_line(item, defs) if "properties" in item else in_words(item, defs) for item in items):
            found.append(f"{op.name}:{name}")
    return found


def test_every_list_of_what_a_write_will_do_is_said_item_by_item():
    """Turning on a ready-made automation said «Lo que podrá hacer, y por qué: 4 elementos»: what it was allowed to do
    was not on the card that asked for the yes."""
    assert [found for op in writes() for found in counted_in_its_preview(op)] == []


# ── A change of settings, every datum by its name ────────────────────────────────────────────────────────────────────


def named_settings(op: Operation) -> bool:
    """Whether ``op``'s name says it changes settings: its entity is an app's settings, or its action changes them."""
    _, entity, action = op.name.split(".")
    return entity == "settings" or action == "settings_update"


def unmarked_settings(op: Operation) -> list[str]:
    """``op`` when its name says it changes settings and its card does not say so."""
    if not named_settings(op):
        return []
    props, defs = schema_of(op)
    card = card_of(op, {name: sample(prop, defs) for name, prop in props.items()})
    return [] if card["settings"] is True else [op.name]


@HUB_DB
def test_every_write_of_settings_says_so_on_its_card():
    """«Cambiar en Ventas / TPV: ¡Gracias por su visita!» did not say which setting changed: a write of settings touches
    no record, so its card says so and its line names every datum, the first too («Pie del recibo: …»)."""
    assert len([op for op in writes() if named_settings(op)]) > 15  # positive control: the apps' settings are tools
    assert [found for op in writes() for found in unmarked_settings(op)] == []


@HUB_DB
def test_the_text_of_a_setting_is_on_a_card_of_settings():
    card = card_of(registry["sale.settings.update"], {"receipt_footer": "¡Gracias por su visita!"})
    assert card["settings"] is True
    assert [(field["label"], field["value"]) for field in card["fields"]] == [("Pie del recibo", "¡Gracias por su visita!")]


@HUB_DB
def test_a_change_of_a_record_is_no_card_of_settings():
    assert card_of(registry["service.service.update"], {"id": AN_ID, "min_price": 6500})["settings"] is False
