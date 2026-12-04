"""The key the business signs its payments with, sealed under ``REDSYS_CREDENTIALS_KEY``: only who signs opens it, and
one the server's key cannot open is no key."""

import pytest
from cryptography.fernet import Fernet
from django.conf import settings as configured
from live.errors import Conflict

from apps.redsys import signing_key
from apps.redsys.models import Settings
from base import sealing

from .conftest import SECRET


def kept(key: str = SECRET) -> Settings:
    return Settings(key_token=signing_key.sealed(key))


def test_it_is_kept_sealed_under_its_own_server_key():
    row = kept()
    assert SECRET not in row.key_token
    assert sealing.open_value(row.key_token, key_name="REDSYS_CREDENTIALS_KEY") == SECRET
    assert signing_key.of(row).get_secret_value() == SECRET


def test_it_never_shows_itself_where_it_is_printed():
    key = signing_key.of(kept())
    assert SECRET not in repr(key) and SECRET not in str(key)


def test_without_one_there_is_none():
    assert signing_key.of(Settings()) is None


def test_one_the_servers_key_no_longer_opens_is_none(deployment):
    row = kept()
    deployment.REDSYS_CREDENTIALS_KEY = Fernet.generate_key().decode()
    assert signing_key.of(row) is None


@pytest.mark.parametrize("server_key", ["", "not a fernet key"])
def test_without_the_servers_key_none_is_kept_nor_opened(deployment, server_key):
    row = kept()
    deployment.REDSYS_CREDENTIALS_KEY = server_key
    assert signing_key.storage_available() is False
    assert signing_key.of(row) is None
    with pytest.raises(Conflict) as refused:
        signing_key.sealed(SECRET)
    assert refused.value.code == "redsys.key_storage_unavailable"
    # Nothing of the key nor of the server's setting reaches the person, nor hangs from the error.
    assert SECRET not in str(refused.value) and "REDSYS_CREDENTIALS_KEY" not in str(refused.value)
    assert refused.value.__cause__ is None and refused.value.__suppress_context__


def test_the_automations_key_opens_nothing_of_it(deployment):
    row = kept()
    deployment.FLOW_SECRETS_KEY, deployment.REDSYS_CREDENTIALS_KEY = configured.REDSYS_CREDENTIALS_KEY, ""
    # The same key under the automations' name opens it: only the name tells them apart.
    assert sealing.open_value(row.key_token, key_name="FLOW_SECRETS_KEY") == SECRET
    assert signing_key.of(row) is None
