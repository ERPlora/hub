"""Every visible text of the agent has its Spanish translation, compiled and current."""

from pathlib import Path

from django.apps import apps
from django.utils import translation

from apps.agent import acting, prohibited, queries
from apps.agent.models import Assignment
from base.tests.po import (
    catalogue_key,
    compiled_differences,
    config_texts,
    missing_from_catalogue,
    model_texts,
    module_texts,
    untranslated,
)

LOCALE = Path(apps.get_app_config("agent").path) / "locale" / "es" / "LC_MESSAGES"


def visible_texts() -> set[str]:
    config = apps.get_app_config("agent")
    lazies = [
        *config_texts(config),
        *config.permissions.values(),
        *(label for values in config.choices.values() for _code, label in values),
        *model_texts((Assignment,)),
        *module_texts(acting, queries),
        *(group.title for group in prohibited.GROUPS),
        *(text for group in prohibited.GROUPS for entry in group.entries for text in (entry.title, entry.reason)),
    ]
    with translation.override("en"):
        return {catalogue_key(text) for text in lazies}


def test_every_entry_has_a_spanish_translation():
    assert untranslated(LOCALE / "django.po") == []


def test_every_visible_text_is_in_the_catalog():
    assert missing_from_catalogue(visible_texts(), LOCALE / "django.po", more_than=30, with_context=0) == set()


def test_the_compiled_catalog_is_current():
    assert compiled_differences(LOCALE) == {}


def test_spanish_texts():
    config = apps.get_app_config("agent")
    with translation.override("es"):
        assert str(config.verbose_name) == "Agente"
