"""What the inbox's settings take (WHATSAPP_INBOX-F40)."""

import pydantic
import pytest

from apps.whatsapp_inbox.schemas.settings import SettingsUpdateIn


def test_what_is_not_sent_is_told_from_turning_it_off():
    assert SettingsUpdateIn().sign_messages is None
    assert SettingsUpdateIn(sign_messages=False).sign_messages is False


def test_only_on_or_off_is_taken():
    with pytest.raises(pydantic.ValidationError):
        SettingsUpdateIn(sign_messages="sometimes")
