"""How the Google reviews of the page stand reaches the assistant's model in words, never by a code such as «waiting»
or «unavailable»."""

import pytest

from base.tests.screen_read import read_as

SAID = {
    "empty": "Sin enlace",
    "waiting": "Esperando a Google",
    "ready": "Se muestran",
    "failed": "Google no respondió",
    "unavailable": "Aún no disponibles",
}


@pytest.mark.parametrize("operation", ["website.site.get", "website.site.save"])
@pytest.mark.parametrize("code", list(SAID))
def test_how_the_reviews_stand_reaches_the_model_in_words(operation, code):
    assert read_as(operation, {"reviews": {"state": code}}, "es") == {"reviews": {"state": SAID[code]}}
