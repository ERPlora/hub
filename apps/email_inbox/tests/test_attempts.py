"""A note added twice by the same attempt (EMAIL_INBOX-F17): the answer of the first was lost on its way and «Add note»
sends it again with its key. One note; the retry gets the one the first added."""

import pytest

from apps.email_inbox.models import Note
from base.tests.sent_twice import sent_twice

from .conftest import HUB_DB, events, make_account, make_conversation, run

pytestmark = HUB_DB
KEY = "note-0190c5a0-0001"


@pytest.fixture
def conversation():
    return make_conversation(make_account("citas@salon.example"), "ana@cliente.example", contact_name="Ana")


def note(conversation, text="Call her after five", **more):
    return run("email_inbox.note.add", {"id": str(conversation.id), "text": text, **more})


def test_a_note_sent_again_by_the_same_attempt_gets_the_note_it_added(conversation):
    first, again = sent_twice("email_inbox.note.add", lambda **key: note(conversation, **key), KEY)
    assert (again.id, again.text) == (first.id, "Call her after five")
    assert Note.objects.count() == 1
    assert [told["id"] for told in events("email_inbox.note.added")] == [str(first.id)]
