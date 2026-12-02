"""The assistant's card of a new table (TABLE-F02) says it is a table when nothing sent says which: «Crear en Mesas.» and
«Crear en Mesas: Terraza» could be a zone as well."""

import json
from pathlib import Path

import pytest
from django.apps import apps
from live.operations import get

from apps.table.tests.conftest import HUB_DB, ctx_for, make_zone
from base import assistant

pytestmark = HUB_DB


def its_data(sent: dict, language: str) -> list[tuple[str, object]]:
    card = assistant.cards.card(get("table.table.create"), sent, language, ctx_for(language=language))
    return [(field["name"], field["value"]) for field in card["fields"]]


def new_table(language: str) -> str:
    """As the window that adds one is titled."""
    words = json.loads((Path(apps.get_app_config("table").path) / "frontend/locale" / f"{language}.json").read_text())
    return words["table"]["form"]["titleNew"]


@pytest.mark.parametrize("language", ["en", "es"])
def test_a_new_table_without_its_number_is_said_as_its_window_is_titled(language):
    zone = make_zone("Terraza")
    assert its_data({}, language) == [("number", new_table(language))]
    assert its_data({"zone_id": str(zone.id)}, language) == [("number", new_table(language)), ("zone_id", "Terraza")]


@pytest.mark.parametrize("sent", [{"number": "15"}, {"name": "Rincón"}])
def test_a_new_table_with_its_number_or_its_name_is_said_by_it(sent):
    assert its_data(sent, "es") == list(sent.items())
