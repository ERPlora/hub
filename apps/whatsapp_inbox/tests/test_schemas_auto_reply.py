"""What an automatic reply may send (WHATSAPP_INBOX-F41): a text to an exact number, quiet for a person by default."""

import pydantic
import pytest

from apps.whatsapp_inbox.schemas.auto_reply import AutoReplyIn


def test_it_keeps_quiet_for_a_person_unless_it_answers_a_yes():
    assert AutoReplyIn(phone="+34600111222", text="Hola").after_yes is False


@pytest.mark.parametrize("text", ["", "x" * 4097])
def test_it_never_sends_an_empty_text_nor_one_whatsapp_refuses(text):
    with pytest.raises(pydantic.ValidationError):
        AutoReplyIn(phone="+34600111222", text=text)
