"""The same attempt at a note sent several times at once (EMAIL_INBOX-F17), each in its own session: one note."""

from functools import partial

import pytest

from apps.email_inbox.models import Note
from base.tenancy.tests.concurrency import at_once

from .conftest import HUB_DB_COMMITTED, make_account, make_conversation
from .test_attempts import KEY, note

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("plan_with_room")]


def test_the_same_note_three_times_at_once_is_one_note():
    conversation = make_conversation(make_account("citas@salon.example"), "ana@cliente.example")
    results = at_once(*[partial(note, conversation, attempt_key=KEY)] * 3)
    assert len({result.id for result in results}) == 1
    assert Note.objects.count() == 1
