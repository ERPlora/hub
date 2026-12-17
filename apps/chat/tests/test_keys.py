"""The chat's key: the link of an email's one conversation with a business, signed with the Hub's secret; only its hash is
kept."""

import hashlib
import re
import uuid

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
