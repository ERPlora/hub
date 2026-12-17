"""The chat's keys: the link of an email's one conversation with a business, and the provisional key of the browser that
started it, both signed with the Hub's secret; only their hashes are kept."""

import base64
import hashlib
import hmac
import re
import uuid

from django.conf import settings

from apps.chat import keys

URLSAFE = re.compile(r"^[A-Za-z0-9_-]{43}$")
SALON = uuid.uuid7()


def test_what_is_kept_of_a_key_is_its_sha256():
    assert keys.hash_key("abc") == hashlib.sha256(b"abc").hexdigest()


def test_an_email_s_key_is_the_same_each_time_whatever_its_capitals_and_spaces():
    key = keys.key_for(SALON, "carmen@correo.example")
    assert URLSAFE.match(key)
    assert keys.key_for(SALON, "  Carmen@Correo.EXAMPLE ") == key


def test_another_email_or_another_business_has_another_key():
    key = keys.key_for(SALON, "carmen@correo.example")
    assert keys.key_for(SALON, "lucia@correo.example") != key
    assert keys.key_for(uuid.uuid7(), "carmen@correo.example") != key


def test_without_the_hub_s_secret_nobody_works_the_key_out(settings):
    key = keys.key_for(SALON, "carmen@correo.example")
    settings.SECRET_KEY = "another-hub-secret"
    assert keys.key_for(SALON, "carmen@correo.example") != key


def test_an_email_is_compared_without_its_capitals_nor_the_spaces_around_it():
    assert keys.normalized("  Carmen@Correo.EXAMPLE\t") == "carmen@correo.example"


def test_a_conversation_s_provisional_key_is_the_one_its_browser_kept_before_and_never_its_email_s():
    conversation = uuid.uuid7()
    signed = hmac.new(settings.SECRET_KEY.encode(), f"chat:conversation:{conversation}".encode(), hashlib.sha256)
    key = keys.provisional_key(conversation)
    assert key == base64.urlsafe_b64encode(signed.digest()).decode().rstrip("=")
    assert URLSAFE.match(key)
    assert keys.provisional_key(uuid.uuid7()) != key
