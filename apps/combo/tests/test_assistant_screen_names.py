"""What the assistant hears of a choice that is not offered is what the menu builder says of it, never the code
(COMBO-F05, F12, F13)."""

import json
from pathlib import Path

import pytest
from django.apps import apps
from live.assistant.screen_names import screen_names
from live.operations import get

from .conftest import HUB_DB, make_combo, make_group, make_option, make_product, run

pytestmark = HUB_DB

LOCALE = Path(apps.get_app_config("combo").path) / "frontend" / "locale"


@pytest.mark.parametrize(("language", "offered"), [("en", {}), ("es", {"offered": "Se ofrece"})])
def test_each_status_of_a_choice_reaches_the_model_as_the_builder_says_it(language, offered):
    """In English «Offered» says no more than its code, so the answer leaves it out."""
    said = json.loads((LOCALE / f"{language}.json").read_text(encoding="utf-8"))["combo"]["choices"]["status"]
    written = {"groups": [{"options": [{"status": status} for status in ("offered", *said)]}]}

    assert screen_names(get("combo.combo.get"), written, language)["groups.options.status"] == {**offered, **said}


def test_a_menu_read_by_the_assistant_names_why_a_choice_is_not_offered():
    menu = make_combo("Menu of the day")
    make_option(make_group(menu, "Starters"), make_product("Lentils"), is_available=False)

    answer = run("combo.combo.get", {"id": str(menu.id)}).model_dump(mode="json")

    assert screen_names(get("combo.combo.get"), answer, "es")["groups.options.status"] == {"sold_out": "Agotado"}
