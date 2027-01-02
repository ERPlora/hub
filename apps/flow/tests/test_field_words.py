"""Every datum the automation editor can offer has its words in English and in Spanish (FLOW-F11:
«the data are named in the screen's language, never with their internal name»).

The editor names a datum by ``flow.fields.<name>`` of ``frontend/locale/{en,es}.json`` (``fieldLabel``
of ``frontend/lib/phrasing.ts``), each part of a dotted path apart (``pathLabel``); a name without its
words falls back to the internal name humanized, in English on a Spanish screen («Start date label»).
Nothing else stops a module from adding a field without them, so this guardrail walks every name the
editor can offer, of every installed module and not only the ones a test hub turns on:

- what each action and read of the catalog asks for and leaves (``action_fields``, ``action_outputs``);
- what each event brings (the «What brought it» data of «Which data?»): the keys of every payload a
  module's ``services`` (a file or a package) gives ``record_event``, read from its source by ``apps/flow/payloads.py``,
  since an event declares no schema. A payload the reader cannot follow fails too, so a new way of building one is
  taught there instead of slipping by.

The editor's own data (a call's ``status``, an answer's ``approved``…) are checked by
``frontend/lib/phrasing.test.ts``.
"""

import json
from collections import defaultdict
from pathlib import Path

import pytest
from django.apps import apps

from apps.flow import queries
from apps.flow.payloads import PayloadReader, services_source

from .conftest import A, HUB_DB

pytestmark = HUB_DB

LOCALE = Path(apps.get_app_config("flow").path) / "frontend" / "locale"


def words(language: str) -> dict[str, str]:
    return json.loads((LOCALE / f"{language}.json").read_text(encoding="utf-8"))["flow"]["fields"]


def without_words(names: dict[str, set[str]]) -> dict[str, list[str]]:
    """``{name: where it comes from}`` of the names (each part of a dotted one) without their words in
    English or in Spanish."""
    en, es = words("en"), words("es")
    found: dict[str, set[str]] = defaultdict(set)
    for name, where in names.items():
        for part in name.split("."):
            if not (en.get(part, "").strip() and es.get(part, "").strip()):
                found[part] |= where
    return {part: sorted(where)[:3] for part, where in sorted(found.items())}


# --- What the actions and reads ask for and leave ------------------------------------------------


def catalog_names() -> dict[str, set[str]]:
    """Everything the editor offers, the cancellations only «Ask me first» may use included (``ask_first_catalog``)."""
    names: dict[str, set[str]] = defaultdict(set)
    for name, op in queries.catalog.ask_first_catalog(A).items():
        for field in queries.catalog.action_fields(op):
            names[field["name"]].add(f"{name} asks for it")
        for output in queries.catalog.action_outputs(op):
            names[output].add(f"{name} leaves it")
    return names


def test_the_catalog_reaches_every_module_with_actions():
    covered = {op.app_label for op in queries.catalog.catalog_operations(A).values()}
    assert {"appointment", "reservation", "sale", "task", "inventory"} <= covered
    names = catalog_names()
    assert "appointment.appointment.get leaves it" in names["start_date_label"]
    assert "reservation.reservation.get leaves it" in names["date_label"]
    assert "reservation.reservation.cancel asks for it" in names["reason"]


def test_every_field_an_action_asks_for_or_leaves_has_its_words():
    assert without_words(catalog_names()) == {}


@pytest.mark.parametrize("language", ["en", "es"])
@pytest.mark.parametrize(
    "action",
    [
        "sale__record__get",
        "combo__option__get",
        "staff__role__detail",
        "staff__time_off__get",
        "customer__group__detail",
        "customer__tag__detail",
        "customer__order__get",
        "whatsapp_inbox__note__get",
        "whatsapp_inbox__template__get",
        "email_inbox__note__get",
        "email_inbox__account__get",
        "email_inbox__message__get",
        "schedule__special_day__get",
        "schedule__override__get",
        "inventory__category__get",
        "combo__group__get",
        "kitchen__station__get",
        "kitchen__item__get",
        "tax__rule__get",
        "appointment__blocked_time__get",
    ],
)
def test_a_read_that_names_a_record_on_the_assistants_card_has_a_name_of_its_own(action, language):
    """The catalog offers every operation with a declared permission, these reads too: without a name of their own the
    editor composes one from their id («Get · Sales & POS (Record)»)."""
    assert queries.catalog.catalog_operations(A)[action.replace("__", ".")]
    actions = json.loads((LOCALE / f"{language}.json").read_text(encoding="utf-8"))["flow"]["actions"]
    assert actions.get(action, "").strip()


def test_every_action_that_takes_a_grant_means_a_voucher_and_says_so():
    """``grant_id`` is a voucher sold in every action that asks for it or leaves it, as the Sales card calls it; so are the
    data of one the reads of Services leave (``grant_count``, ``granted_at``): never a permission's."""
    names = catalog_names()
    assert {name.split(".")[0] for name in (where.split()[0] for where in names["grant_id"])} == {"sale", "service"}
    assert (words("en")["grant_id"], words("es")["grant_id"]) == ("Voucher", "Bono")
    assert {name.split(".")[0] for datum in ("grant_count", "granted_at") for name in (where.split()[0] for where in names[datum])} == {"service"}
    assert {(datum, words("en")[datum], words("es")[datum]) for datum in ("grant_count", "granted_at")} == {
        ("grant_count", "Vouchers sold", "Bonos vendidos"),
        ("granted_at", "Sold on", "Fecha de venta"),
    }


def flow_texts(node: object, path: str = "flow") -> dict[str, str]:
    """Every text of the catalog under ``node``, by its dotted key."""
    if isinstance(node, str):
        return {path: node}
    children = node.items() if isinstance(node, dict) else enumerate(node)
    return {text: value for key, child in children for text, value in flow_texts(child, f"{path}.{key}").items()}


@pytest.mark.parametrize("language", ["en", "es"])
def test_a_sales_department_goes_by_the_word_sales_gives_it(language):
    """Sales shows a ``sale.department`` as a section (its «Sections» tab, the card of its assistant), so whoever builds an
    automation has to recognize it by that same word. It is read from the Sales catalog: if Sales changes its word, these
    texts follow. The keys stay, they are the operations' and events' names."""
    sale = json.loads((Path(apps.get_app_config("sale").path) / "frontend" / "locale" / f"{language}.json").read_text(encoding="utf-8"))
    one, many = (sale["sale"]["departments"]["entity"][size] for size in ("one", "many"))
    flow = json.loads((LOCALE / f"{language}.json").read_text(encoding="utf-8"))["flow"]

    assert {action: flow["actions"][f"sale__department__{action}"].count(one) for action in ("create", "update", "delete")} == {
        "create": 1,
        "update": 1,
        "delete": 1,
    }
    assert flow["actions"]["sale__department__list"].count(many) == 1
    assert {event: flow["events"][f"sale__department__{event}"].count(one) for event in ("created", "updated", "deleted")} == {
        "created": 1,
        "updated": 1,
        "deleted": 1,
    }
    assert {field: flow["fields"][field] for field in ("department", "department_id")} == {
        "department": one.capitalize(),
        "department_id": one.capitalize(),
    }
    assert [key for key, text in flow_texts(flow).items() if "department" in text.lower() or "departament" in text.lower()] == []


@pytest.mark.parametrize("language", ["en", "es"])
def test_a_schedule_override_goes_by_the_word_schedule_gives_it(language):
    """Schedule shows a ``schedule.override`` as a temporary change (its «Temporary changes» list, «New temporary change»),
    never as an exception, so whoever builds an automation has to recognize it by that same word. It is read from the
    Schedule catalog: if Schedule changes its word, these texts follow. The keys stay, they are the operations' and events'
    names, and an action or event of an override added later has to say it too."""
    schedule = json.loads(
        (Path(apps.get_app_config("schedule").path) / "frontend" / "locale" / f"{language}.json").read_text(encoding="utf-8")
    )
    one, many = (schedule["schedule"]["overrides"]["entity"][size] for size in ("one", "many"))
    flow = json.loads((LOCALE / f"{language}.json").read_text(encoding="utf-8"))["flow"]
    prefix = "schedule__override__"
    actions = {key.removeprefix(prefix): text for key, text in flow["actions"].items() if key.startswith(prefix)}
    events = {key.removeprefix(prefix): text for key, text in flow["events"].items() if key.startswith(prefix)}

    assert {"create", "list", "get", "update"} <= actions.keys()
    assert {"created", "updated", "deleted"} <= events.keys()
    assert {action: text.count(many if action == "list" else one) for action, text in actions.items()} == dict.fromkeys(actions, 1)
    assert {event: text.count(one) for event, text in events.items()} == dict.fromkeys(events, 1)
    assert flow["fields"]["override"] == one.capitalize()
    assert [
        key
        for key, text in flow_texts(flow).items()
        if "override" in key and ("excepci" in text.lower() or "exception" in text.lower())
    ] == []


# --- What the events bring ------------------------------------------------------------------------

def event_names() -> tuple[dict[str, set[str]], list[str]]:
    """``({key: where it is sent}, unread payloads)`` of the events of every installed module."""
    names: dict[str, set[str]] = defaultdict(set)
    unread: list[str] = []
    for label, config in sorted(queries.catalog.active_apps(A).items()):
        source, name = services_source(Path(config.path))
        if not source:
            continue
        reader = PayloadReader(source, f"apps/{label}/{name}")
        for key, where in reader.keys.items():
            names[key] |= where
        unread += reader.unread
    return names, unread


def test_the_reader_reads_every_payload_of_the_modules():
    names, unread = event_names()
    assert unread == []
    # Positive control: what Appointments' and Reservations' events carry is found.
    assert {"start", "customer_id", "party_size"} <= set(names)
    assert len(names) > 100


def test_every_datum_an_event_brings_has_its_words():
    assert without_words(event_names()[0]) == {}
