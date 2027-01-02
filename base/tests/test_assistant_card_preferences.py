"""The card of changing one's own preferences from the assistant (``base.profile.preferences_set``, BASE-F64): it says
what was asked and nothing else, and the yes changes only that. Asked only for the language, the model had to make up
the theme, the palette and the size to call it: the card read «English · 100%» and the yes wiped the person's own
appearance."""

import json
from pathlib import Path

import pytest
from django.conf import settings
from live.context import OperationContext
from live.operations import get

from base import cards
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.assistant_context import owner_of_a
from base.tests.card_values import ctx

__all__ = ["in_business_a"]

pytestmark = HUB_DB

SET = "base.profile.preferences_set"
MINE = {"language": "es", "theme_mode": "dark", "palette": "forest"}
#: The key under ``base.profile.prefs`` of base's catalogue that «My profile» names each of these preferences by.
SCREEN_KEYS = {"language": "language", "theme_mode": "mode", "palette": "palette"}


def line(arguments: dict, language: str) -> list[tuple]:
    fields = cards.card(get(SET), arguments, language, ctx(language=language))["fields"]
    return [(field["name"], field["kind"], field["label"], field["value"]) for field in fields]


def kept(person: OperationContext) -> dict:
    """The preferences «My profile» keeps for ``person``."""
    profile = get("base.profile.get")
    answer = profile(person, profile.input()).model_dump()
    return {name: answer[name] for name in MINE}


@pytest.fixture
def owner(make_user) -> OperationContext:
    person = owner_of_a(make_user, "es")
    choose = get(SET)
    choose(person, choose.input(**MINE))
    return person


@pytest.mark.parametrize(
    ("language", "expected"),
    [
        (
            "en",
            [
                ("language", "text", "Language", "The business's language"),
                ("theme_mode", "text", "Theme", "The business's appearance"),
                ("palette", "text", "Theme palette", "The business's palette"),
            ],
        ),
        (
            "es",
            [
                ("language", "text", "Idioma", "El idioma del negocio"),
                ("theme_mode", "text", "Tema", "La apariencia del negocio"),
                ("palette", "text", "Paleta de tema", "La paleta del negocio"),
            ],
        ),
    ],
)
def test_back_to_the_business_s_is_said_and_never_left_blank(language, expected):
    """Empty is a choice of «My profile»; a blank datum does not show, and the card would say nothing of what it does."""
    assert line({"language": "", "theme_mode": "", "palette": ""}, language) == expected


@pytest.mark.parametrize("language", ["en", "es"])
@pytest.mark.parametrize(("name", "key"), SCREEN_KEYS.items())
def test_the_card_names_a_preference_as_my_profile_does(name, key, language):
    """A setting has one name: the card says the one «My profile» shows."""
    catalogue = json.loads((Path(settings.BASE_DIR) / f"base/frontend/locale/{language}.json").read_text())
    [(_, _, label, _)] = line({name: MINE[name]}, language)
    assert label == catalogue["base"]["profile"]["prefs"][key]
