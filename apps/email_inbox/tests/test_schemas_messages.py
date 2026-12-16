"""What reading the emails of a conversation takes: the thread names its conversation, by id or as a person names it,
and pages of at most a hundred."""

import uuid

import pytest
from pydantic import ValidationError

from apps.email_inbox.schemas.messages import MessageListIn


def test_the_thread_names_its_conversation_and_pages_of_at_most_a_hundred():
    assert MessageListIn(conversation="Ana").limit == 50
    with pytest.raises(ValidationError):
        MessageListIn()
    with pytest.raises(ValidationError):
        MessageListIn(id=uuid.uuid4(), limit=101)
