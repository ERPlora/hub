"""A secret kept encrypted under a key of the environment, named by its setting."""

import pytest
from cryptography.fernet import Fernet

from base import sealing

KEY_NAME = "SEALING_TESTS_KEY"
OTHER_NAME = "SEALING_TESTS_OTHER_KEY"
VALUE = "sk_live_123 · ñ"


@pytest.fixture
def key(settings):
    settings.SEALING_TESTS_KEY = Fernet.generate_key().decode()
    return settings.SEALING_TESTS_KEY


def test_a_value_is_sealed_and_opened_with_the_key_of_that_name(key):
    token = sealing.seal(VALUE, key_name=KEY_NAME)
    assert isinstance(token, str) and "sk_live_123" not in token
    assert Fernet(key).decrypt(token).decode() == VALUE
    assert sealing.open_value(token, key_name=KEY_NAME) == VALUE
    assert sealing.available(KEY_NAME) is True


def test_spaces_around_the_key_do_not_count(key, settings):
    token = sealing.seal(VALUE, key_name=KEY_NAME)
    settings.SEALING_TESTS_KEY = f"\u00a0 {key}\n"  # the no-break space a paste brings is no base64
    assert sealing.open_value(token, key_name=KEY_NAME) == VALUE


def test_each_name_has_its_own_key(key, settings):
    token = sealing.seal(VALUE, key_name=KEY_NAME)
    assert sealing.available(OTHER_NAME) is False  # no setting of that name at all
    settings.SEALING_TESTS_OTHER_KEY = Fernet.generate_key().decode()
    assert sealing.available(OTHER_NAME) is True
    with pytest.raises(sealing.Unreadable):
        sealing.open_value(token, key_name=OTHER_NAME)


@pytest.mark.parametrize("unusable", ["", "   ", None, 5, "not a fernet key", "clave-ñ", "YQ=="])
def test_without_a_usable_key_nothing_is_sealed_or_opened(key, settings, unusable):
    token = sealing.seal(VALUE, key_name=KEY_NAME)
    settings.SEALING_TESTS_KEY = unusable
    assert sealing.available(KEY_NAME) is False
    with pytest.raises(sealing.Unavailable) as sealed:
        sealing.seal(VALUE, key_name=KEY_NAME)
    with pytest.raises(sealing.Unavailable) as opened:
        sealing.open_value(token, key_name=KEY_NAME)
    for error in (str(sealed.value), str(opened.value)):
        assert KEY_NAME in error  # it names the setting to fix, and nothing of what it was asked to keep
        assert "sk_live_123" not in error and token not in error


@pytest.mark.parametrize("kept", ["nonsense", "", "ñ", "\ud800"])
def test_what_is_not_a_sealed_value_cannot_be_opened(key, kept):
    with pytest.raises(sealing.Unreadable):
        sealing.open_value(kept, key_name=KEY_NAME)


def test_a_sealed_value_that_is_not_text_is_unreadable_and_its_bytes_do_not_show(key):
    kept = Fernet(key).encrypt(b"\xff\xfe").decode()
    with pytest.raises(sealing.Unreadable) as error:
        sealing.open_value(kept, key_name=KEY_NAME)
    # The decoding error holds the opened bytes: a traceback must not print it.
    assert error.value.__cause__ is None and error.value.__suppress_context__ is True
