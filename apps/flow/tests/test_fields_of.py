"""A datum whose name means something else in another app goes, in a step of its own app and entity, by that app's
word (``flow.fieldsOf.<app>__<entity>`` of ``frontend/locale/{en,es}.json``, ``fieldLabel`` of
``frontend/lib/phrasing.ts``; FLOW-F11): an email's ``to`` is «Para», never the «Hasta» of a range of dates. Each of
those words has to name a datum some action or read of that entity asks for or leaves (a step's own datum, never one
inside it): one that names nothing is a word nobody reads, and a renamed datum would silently go back to the other
app's word."""

import json
from collections import defaultdict
from pathlib import Path

from django.apps import apps

from apps.flow import queries

from .conftest import A, HUB_DB

pytestmark = HUB_DB

LOCALE = Path(apps.get_app_config("flow").path) / "frontend" / "locale"


def fields_of(language: str) -> dict[str, dict[str, str]]:
    return json.loads((LOCALE / f"{language}.json").read_text(encoding="utf-8"))["flow"]["fieldsOf"]


def data_of_each_entity() -> dict[str, set[str]]:
    """``{<app>__<entity>: the data its actions and reads ask for or leave}``, a step's own data only."""
    found: dict[str, set[str]] = defaultdict(set)
    for name, op in queries.catalog.ask_first_catalog(A).items():
        app, entity, _ = name.split(".")
        found[f"{app}__{entity}"] |= {field["name"] for field in queries.catalog.action_fields(op)}
        found[f"{app}__{entity}"] |= {path.split(".")[0] for path in queries.catalog.action_outputs(op)}
    return found


def test_each_word_of_an_app_names_a_datum_its_entity_asks_for_or_leaves():
    data = data_of_each_entity()
    for language in ("en", "es"):
        words = fields_of(language)
        assert words, language
        stray = {entity: sorted(set(names) - data[entity]) for entity, names in words.items() if set(names) - data[entity]}
        assert stray == {}, language
