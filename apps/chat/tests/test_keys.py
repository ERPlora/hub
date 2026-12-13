"""The chat's keys: a conversation's link, signed with the Hub's secret, and a device's cookie; only their hashes are
kept."""

import hashlib
import re
import uuid

from apps.chat import keys

URLSAFE = re.compile(r"^[A-Za-z0-9_-]{43}$")


def test_what_is_kept_of_a_key_is_its_sha256():
    assert keys.hash_key("abc") == hashlib.sha256(b"abc").hexdigest()


def test_a_conversation_s_link_key_is_the_same_each_time_and_its_own(settings):
    conversation, other = uuid.uuid7(), uuid.uuid7()
    key = keys.key_for(conversation)
    assert URLSAFE.match(key)
    assert keys.key_for(conversation) == key != keys.key_for(other)
    settings.SECRET_KEY = "another-hub-secret"
    assert keys.key_for(conversation) != key


def test_a_device_s_key_is_new_each_time():
    first, second = keys.new_device_key(), keys.new_device_key()
    assert URLSAFE.match(first) and first != second


def test_the_device_is_remembered_six_months_by_its_cookie():
    assert (keys.COOKIE, keys.COOKIE_AGE) == ("chat_device", 183 * 24 * 60 * 60)
