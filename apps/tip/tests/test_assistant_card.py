"""The assistant's card of Tips' settings names the suggestion that comes chosen as Tips › Settings does («Sugerencia
1», «Sin propina»), never by its position (TIP-F01): «Cambiar en Propinas: Sugerencia marcada: 1»."""

import dataclasses

import pytest
from live.operations import get

from base import assistant

from .conftest import HUB_DB, ctx_for

pytestmark = HUB_DB

SAID = {
    "es": {0: "Sin propina", 1: "Sugerencia 1", 3: "Sugerencia 3"},
    "en": {0: "No tip", 1: "Suggestion 1", 3: "Suggestion 3"},
}


@pytest.mark.parametrize("language", ["es", "en"])
@pytest.mark.parametrize("chosen", [0, 1, 3])
def test_the_suggestion_that_comes_chosen_is_said_as_the_settings_say_it(language, chosen):
    ctx = dataclasses.replace(ctx_for("hub_owner"), language=language)
    fields = assistant.cards.card(get("tip.settings.update"), {"preselected": chosen}, language, ctx)["fields"]
    (said,) = [field for field in fields if field["name"] == "preselected"]
    assert (said["value"], said.get("choice")) == (SAID[language][chosen], True)
