"""Every visible text of Chat has its Spanish translation, compiled and current."""

from pathlib import Path

from django.apps import apps
from django.utils import translation
from django.utils.translation import gettext_lazy

from apps.chat.models import Attachment, BlockedEmail, Conversation, Message, Settings
from apps.chat.queries import attachments, blocking, conversations
from apps.chat.queries import public as page
from apps.chat.schemas import CONVERSATION, OPEN_TO_CUSTOMERS, WEBSITE_BUTTON, WHICH_CONVERSATION, messages, public
from apps.chat.services import attempts, sending
from base.tests.po import catalogue_key, compiled_differences, config_texts, missing_from_catalogue, model_texts, untranslated

LOCALE = Path(apps.get_app_config("chat").path) / "locale" / "es" / "LC_MESSAGES"


def visible_texts() -> set[str]:
    """The catalogue key of every lazy text the app shows (menu, store, bell, device notices, admin, error messages)."""
    config = apps.get_app_config("chat")
    lazies = [
        *config_texts(config),
        *(text for counter in config.bell for text in (counter.label, counter.title, counter.body, counter.action_label)),
        *(title for notice in config.notices for title in notice.title),
        conversations.GONE,
        conversations.NO_CONVERSATION_MATCHES,
        conversations.SEVERAL_CONVERSATIONS_MATCH,
        WHICH_CONVERSATION,
        gettext_lazy(CONVERSATION),
        gettext_lazy(OPEN_TO_CUSTOMERS),
        gettext_lazy(WEBSITE_BUTTON),
        attachments.UNREADABLE,
        attachments.FILE_GONE,
        messages.EMPTY_MESSAGE,
        public.NOT_TAKEN,
        messages.TOO_MANY_FILES,
        page.LINK_GONE,
        sending.CLOSED,
        sending.EMAIL_REQUIRED,
        sending.NO_ROOM,
        sending.NOT_KEPT,
        sending.TOO_MANY,
        sending.BUSY,
        sending.THIS_BUSINESS,
        blocking.CANNOT_WRITE,
        attempts.KEY_REUSED,
    ]
    lazies += model_texts((Settings, Conversation, Message, Attachment, BlockedEmail))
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
        assert str(page.LINK_GONE) == "Este enlace ya no abre ninguna conversación. Puedes empezar otra."
        assert str(conversations.GONE) == "Esta conversación ya no existe."
        assert str(blocking.CANNOT_WRITE) == "No puedes escribir en este chat."
        assert str(attempts.KEY_REUSED) == "Con la clave de este mensaje ya se envió otro distinto. Envía este con una clave propia."
        assert str(Conversation._meta.get_field("started_at").verbose_name) == "empezada el"
