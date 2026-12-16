"""Every visible text of the email inbox has its Spanish translation, compiled and current."""

from pathlib import Path

from django.apps import apps
from django.utils.translation import override

from apps.email_inbox import graph, microsoft, queries, schemas, services
from apps.email_inbox.models.accounts import Account, AccountAccess, Folder, SenderRule, View
from apps.email_inbox.models.conversations import Conversation, Message, Note, OutgoingFile
from apps.email_inbox.models.drafts import Draft
from base.tests.po import (
    catalogue_key,
    compiled_differences,
    config_texts,
    missing_from_catalogue,
    model_texts,
    module_texts,
    operation_titles,
    untranslated,
)

LOCALE = Path(apps.get_app_config("email_inbox").path) / "locale" / "es" / "LC_MESSAGES"


def visible_texts() -> set:
    """The catalogue key of every lazy text the app shows (menu, store, bell, device notices, admin, choices, errors) —
    its English, with its context in front for a ``pgettext_lazy`` — and the titles of its operations' data."""
    config = apps.get_app_config("email_inbox")
    lazies = [
        *config_texts(config),
        *(text for counter in config.bell for text in (counter.label, counter.title, counter.body, counter.action_label)),
        *(text for notice in config.notices for text in notice.title),
        *config.permissions.values(),
        *module_texts(schemas, queries, services, microsoft, graph),
    ]
    lazies += model_texts((Account, Folder, AccountAccess, SenderRule, Conversation, Message, OutgoingFile, Note, Draft))
    # ``Security`` is left out: its labels are the protocols' own names, the same in every language.
    for choices in (
        View,
        Account.Transport,
        Account.Status,
        Folder.Role,
        Conversation.Status,
        Conversation.Channel,
        Message.Direction,
        Message.Origin,
        Message.Status,
        Draft.Status,
    ):
        lazies += list(choices.labels)
    with override("en"):
        return {catalogue_key(text) for text in lazies} | operation_titles("email_inbox")


def test_every_entry_has_a_spanish_translation():
    assert untranslated(LOCALE / "django.po") == []


def test_every_visible_text_is_in_the_catalog():
    """By its whole key, context included: a text whose context has a typo, or that goes back to ``_()`` while its
    entry keeps the context, is missing from the catalogue — on screen it would say another app's Spanish."""
    assert missing_from_catalogue(visible_texts(), LOCALE / "django.po", more_than=100, with_context=2) == set()


def test_the_compiled_catalog_is_current():
    assert compiled_differences(LOCALE) == {}


def test_spanish_texts():
    with override("es"):
        assert str(apps.get_app_config("email_inbox").verbose_name) == "Bandeja de correo"
        assert str(Conversation.Status.PENDING.label) == "Pendiente"
