"""Every visible text of Chat has its Spanish translation, compiled and current."""

from pathlib import Path

from django.apps import apps
from django.utils import translation

from apps.chat import queries, schemas, services
from apps.chat.models import Conversation, Settings
from base.tests.po import catalogue_key, compiled_differences, config_texts, missing_from_catalogue, model_texts, untranslated

LOCALE = Path(apps.get_app_config("chat").path) / "locale" / "es" / "LC_MESSAGES"


def visible_texts() -> set[str]:
    """The catalogue key of every lazy text the app shows (menu, store, bell, admin, error messages)."""
    config = apps.get_app_config("chat")
    lazies = [
        *config_texts(config),
        queries.NOT_FOUND,
        schemas.INVALID_EMAIL,
        schemas.EMPTY_MESSAGE,
        schemas.NOT_TAKEN,
        services.ACCOUNT_GONE,
        services.CLOSED,
        services.NAME_REQUIRED,
        services.EMAIL_REQUIRED,
        services.TOO_MANY,
        services.BUSY,
        services.THIS_BUSINESS,
        *(text for counter in config.bell for text in (counter.label, counter.title, counter.body, counter.action_label)),
    ]
    lazies += model_texts((Settings, Conversation))
    with translation.override("en"):
        return {catalogue_key(text) for text in lazies}


def test_every_entry_has_a_spanish_translation():
    assert untranslated(LOCALE / "django.po") == []


def test_every_visible_text_is_in_the_catalog():
    assert missing_from_catalogue(visible_texts(), LOCALE / "django.po", more_than=20, with_context=2) == set()


def test_the_compiled_catalog_is_current():
    assert compiled_differences(LOCALE) == {}


def test_spanish_texts():
    with translation.override("es"):
        assert str(services.CLOSED) == "Este chat no está disponible."
        assert str(services.TOO_MANY) == "Has enviado muchos mensajes seguidos. Espera unos minutos y vuelve a intentarlo."
        assert str(schemas.INVALID_EMAIL) == "Ese correo no es una dirección válida."
        assert str(queries.NOT_FOUND) == "Este enlace ya no abre ninguna conversación. Puedes empezar otra."
        assert str(Conversation._meta.get_field("started_at").verbose_name) == "empezada el"
