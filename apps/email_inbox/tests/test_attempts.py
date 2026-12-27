"""A note added twice by the same attempt (EMAIL_INBOX-F17): the answer of the first was lost on its way and «Add note»
sends it again with its key. One note; the retry gets the one the first added."""

import pytest
from django.utils import translation
from live.errors import Conflict

from apps.email_inbox.models import Note
from base.tests.sent_twice import sent_twice

from .conftest import HUB_DB, events, make_account, make_conversation, run

pytestmark = HUB_DB
KEY = "note-0190c5a0-0001"


@pytest.fixture
def conversation():
    return make_conversation(make_account("citas@salon.example"), "ana@cliente.example", contact_name="Ana")


def note(conversation, text="Call her after five", ctx=None, **more):
    return run("email_inbox.note.add", {"id": str(conversation.id), "text": text, **more}, ctx)


def test_a_note_sent_again_by_the_same_attempt_gets_the_note_it_added(conversation):
    first, again = sent_twice("email_inbox.note.add", lambda **key: note(conversation, **key), KEY)
    assert (again.id, again.text) == (first.id, "Call her after five")
    assert Note.objects.count() == 1
    assert [told["id"] for told in events("email_inbox.note.added")] == [str(first.id)]


def test_two_attempts_with_the_same_note_are_two_notes(conversation):
    note(conversation, attempt_key=KEY)
    note(conversation, attempt_key=f"{KEY}-other")
    note(conversation)
    note(conversation)
    assert Note.objects.count() == 4


@pytest.mark.parametrize(
    ("language", "said"),
    [
        (
            "en",
            "Your note was already added, as it was before your latest changes: it is in the conversation. Adding a note "
            "again adds another one.",
        ),
        (
            "es",
            "Tu nota ya está puesta, tal como estaba antes de tus últimos cambios: está en la conversación. Si vuelves a "
            "añadir una nota, saldrá otra.",
        ),
    ],
)
def test_its_key_with_another_note_is_refused_saying_that_the_note_is_already_there(conversation, language, said):
    note(conversation, attempt_key=KEY)
    with translation.override(language), pytest.raises(Conflict) as refused:
        note(conversation, "Call her before noon", attempt_key=KEY)
    assert (refused.value.code, refused.value.message) == ("email_inbox.attempt_key_reused", said)
    assert Note.objects.count() == 1
