"""The answer to a change that waits for the team says yes or no: neither is assumed."""

from uuid import uuid4

import pydantic
import pytest

from apps.whatsapp_inbox.schemas.proposals import ProposalAnswerIn


def test_an_answer_says_whether_it_is_a_yes():
    assert ProposalAnswerIn(id=uuid4(), approve=False).approve is False
    with pytest.raises(pydantic.ValidationError):
        ProposalAnswerIn(id=uuid4())
