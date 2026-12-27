"""A note added twice by the same attempt (WHATSAPP_INBOX-F36): the answer of the first was lost on its way and «Add note»
sends it again with its key. One note; the retry gets the one the first added."""

import pytest

from apps.whatsapp_inbox.models.conversations import Note
from base.tests.sent_twice import sent_twice

from .conftest import HUB_DB, events, conv, receive, run

pytestmark = HUB_DB
KEY = "note-0190c5a0-0001"


@pytest.fixture
def conversation():
    receive("wamid.1", contact_name="Ana")
    return conv()


def note(conversation, text="Call her after five", **more):
    return run("whatsapp_inbox.note.add", {"id": str(conversation.id), "text": text, **more})


def test_a_note_sent_again_by_the_same_attempt_gets_the_note_it_added(conversation):
    first, again = sent_twice("whatsapp_inbox.note.add", lambda **key: note(conversation, **key), KEY)
    assert (again.id, again.text) == (first.id, "Call her after five")
    assert Note.objects.count() == 1
    assert [told["id"] for told in events("whatsapp_inbox.note.added")] == [str(first.id)]
