"""What reading the emails of a conversation takes: the thread names its conversation, by id or as a person names it,
and pages of at most a hundred; the chat's transcript reads back from the oldest message it has, a hundred at most."""

import uuid

import pytest
from pydantic import ValidationError

from apps.email_inbox.schemas.messages import MessageListIn, TranscriptIn


def test_the_thread_names_its_conversation_and_pages_of_at_most_a_hundred():
    assert MessageListIn(conversation="Ana").limit == 50
    with pytest.raises(ValidationError):
        MessageListIn()
    with pytest.raises(ValidationError):
        MessageListIn(id=uuid.uuid4(), limit=101)


def test_the_transcript_reads_back_from_a_message_a_hundred_at_most():
    read = TranscriptIn(conversation_id=uuid.uuid4())
    assert (read.before, read.limit) == (None, 50)
    with pytest.raises(ValidationError):
        TranscriptIn(conversation_id=uuid.uuid4(), limit=101)
    with pytest.raises(ValidationError):
        TranscriptIn(conversation_id=uuid.uuid4(), before="the oldest")
