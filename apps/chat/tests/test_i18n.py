"""Every visible text of Chat has its Spanish translation, compiled and current."""

from pathlib import Path

from django.apps import apps
from django.utils import translation

from apps.chat.models import Attachment, Conversation, Device, DeviceConversation, Message, Settings
from apps.chat.queries import attachments, devices
from apps.chat.schemas import messages, public
from apps.chat.services import public as public_writes
from apps.chat.services import sending
from base.tests.po import catalogue_key, compiled_differences, config_texts, missing_from_catalogue, model_texts, untranslated

LOCALE = Path(apps.get_app_config("chat").path) / "locale" / "es" / "LC_MESSAGES"


def visible_texts() -> set[str]:
    """The catalogue key of every lazy text the app shows (menu, store, bell, device notices, admin, error messages)."""
    config = apps.get_app_config("chat")
    lazies = [
        *config_texts(config),
        *(text for counter in config.bell for text in (counter.label, counter.title, counter.body, counter.action_label)),
        *(title for notice in config.notices for title in notice.title),
        devices.GONE,
        attachments.UNREADABLE,
        attachments.FILE_GONE,
        messages.EMPTY_MESSAGE,
        public.NOT_TAKEN,
        messages.FILE_UNREADABLE,
        messages.TOO_MANY_FILES,
        public_writes.LINK_GONE,
        sending.CLOSED,
        sending.EMAIL_REQUIRED,
        sending.NO_ROOM,
        sending.NOT_KEPT,
        sending.TOO_MANY,
        sending.BUSY,
        sending.THIS_BUSINESS,
    ]
    lazies += model_texts((Settings, Conversation, Message, Attachment, Device, DeviceConversation))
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
        assert str(sending.CLOSED) == "Este chat no está disponible."
        assert str(sending.TOO_MANY) == "Has enviado muchos mensajes seguidos. Espera unos minutos y vuelve a intentarlo."
        assert str(sending.NO_ROOM) == "No se pueden recibir archivos en este chat ahora mismo. Manda el mensaje sin ellos."
        assert str(public_writes.LINK_GONE) == "Este enlace ya no abre ninguna conversación. Puedes empezar otra."
        assert str(devices.GONE) == "Esta conversación ya no existe."
        assert str(Conversation._meta.get_field("started_at").verbose_name) == "empezada el"
