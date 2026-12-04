"""Every visible text of Reports has its Spanish translation, compiled and current."""

from pathlib import Path

from django.apps import apps
from django.utils import translation

from apps.reports import interpreter
from base.tests.po import (
    catalogue_key,
    compiled_differences,
    config_texts,
    missing_from_catalogue,
    module_texts,
    untranslated,
)

LOCALE = Path(apps.get_app_config("reports").path) / "locale" / "es" / "LC_MESSAGES"


def visible_texts() -> set[str]:
    """The English source of every lazy text the app shows: its name, its permissions and why a calculation stops."""
    config = apps.get_app_config("reports")
    lazies = [*config_texts(config), *config.permissions.values(), *module_texts(interpreter)]
    with translation.override("en"):
        return {catalogue_key(text) for text in lazies}


def test_every_entry_has_a_spanish_translation():
    assert untranslated(LOCALE / "django.po") == []


def test_every_visible_text_is_in_the_catalog():
    assert missing_from_catalogue(visible_texts(), LOCALE / "django.po", more_than=7, with_context=0) == set()


def test_the_compiled_catalog_is_current():
    assert compiled_differences(LOCALE) == {}


def test_spanish_texts():
    config = apps.get_app_config("reports")
    with translation.override("es"):
        assert str(config.verbose_name) == "Informes"
        assert {name: str(label) for name, label in config.permissions.items()} == {
            "reports.view_report": "Ver los informes, calcularlos, exportarlos y ver sus paneles en Inicio",
            "reports.change_report": (
                "Pedir informes: pedir y cambiar bloques, guardar, renombrar, duplicar y eliminar informes y ponerlos "
                "en Inicio"
            ),
        }
