"""Who signs the responsible declaration and where it is read: ERPlora signs it as the software's producer, never the
business, and it is on VeriFactu › Settings."""

import inspect

from django.apps import apps
from django.utils import translation
from live.operations import get

SETTINGS = "/verifactu/settings"


def test_the_configuration_says_erplora_signs_the_declaration():
    said = " ".join(inspect.getdoc(get("verifactu.config.get").fn).split())
    assert "ERPlora signs" in said.partition("responsible declaration")[2]


def test_the_screen_of_the_declaration_is_settings_in_english_and_ajustes_in_spanish():
    label = {nav.path: nav.label for nav in apps.get_app_config("verifactu").navigation}[SETTINGS]
    with translation.override("en"):
        english = str(label)
    with translation.override("es"):
        spanish = str(label)
    assert (english, spanish) == ("Settings", "Ajustes")
