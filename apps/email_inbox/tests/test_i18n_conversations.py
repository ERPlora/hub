"""Every text of reading and working a conversation (its messages, its refusals and the titles the assistant's card
names each datum by) has its own Spanish in the inbox's catalogue, compiled and current."""

from pathlib import Path

from django.apps import apps
from django.utils.translation import override
from live.operations import registry

from apps.email_inbox.queries import conversations as conversation_reads
from apps.email_inbox.queries import messages as message_reads
from apps.email_inbox.queries import notes as note_reads
from apps.email_inbox.schemas import conversations as conversation_schemas
from apps.email_inbox.schemas import messages as message_schemas
from apps.email_inbox.schemas import notes as note_schemas
from apps.email_inbox.services import conversations as conversation_writes
from apps.email_inbox.services import notes as note_writes
from base.tests.po import catalogue_key, compiled_differences, module_texts, po_entries, untranslated

LOCALE = Path(apps.get_app_config("email_inbox").path) / "locale" / "es" / "LC_MESSAGES"
MODULES = (
    conversation_reads,
    message_reads,
    note_reads,
    conversation_schemas,
    message_schemas,
    note_schemas,
    conversation_writes,
    note_writes,
)
OPERATIONS = {
    "email_inbox.conversation.list",
    "email_inbox.conversation.detail",
    "email_inbox.conversation.mark_read",
    "email_inbox.conversation.assign",
    "email_inbox.conversation.set_status",
    "email_inbox.conversation.move",
    "email_inbox.conversation.link_customer",
    "email_inbox.conversation.transcript",
    "email_inbox.message.list",
    "email_inbox.note.list",
    "email_inbox.note.get",
    "email_inbox.note.add",
    "email_inbox.note.delete",
}


def texts() -> set:
    titles = {field.title for name in OPERATIONS for field in registry[name].input.model_fields.values() if field.title}
    with override("en"):
        return {catalogue_key(text) for text in module_texts(*MODULES)} | titles


def test_every_text_of_working_a_conversation_has_its_own_spanish():
    found = texts()
    # The positive control: the collection found the texts, or the comparison would pass blind.
    assert len(found) > 15
    assert found - set(po_entries(LOCALE / "django.po")) == set()


def test_every_entry_has_its_spanish_and_is_compiled():
    assert untranslated(LOCALE / "django.po") == []
    assert compiled_differences(LOCALE) == {}
