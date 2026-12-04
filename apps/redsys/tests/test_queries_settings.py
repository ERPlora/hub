"""``redsys.settings.get``: what the settings screen and the table's page need to know, never the key (REDSYS-F01,
REDSYS-F02)."""

import pytest
from cryptography.fernet import Fernet
from live.errors import PermissionDenied

from apps.redsys.models import Settings
from base.tenancy.context import use_hub

from .conftest import DETAILS, HUB_DB, SECRET, B, ctx_for, run, settings_saved

pytestmark = HUB_DB


def read(ctx=None):
    return run("redsys.settings.get", {}, ctx)


def test_until_saved_the_factory_values_and_nothing_is_written():
    assert read().model_dump() == {
        "merchant_code": "",
        "terminal": "",
        "key_saved": False,
        "environment": "test",
        "live_allowed": False,
        "test_payments_charge": True,
        "table_payments": False,
        "ready": False,
        "key_storage_available": True,
    }
    assert Settings.objects.count() == 0


def test_the_saved_settings_never_carry_the_key_nor_what_it_was_sealed_into():
    settings_saved()
    said = read()
    assert (said.merchant_code, said.terminal, said.key_saved) == (*DETAILS.values(), True)
    dumped = said.model_dump_json()
    assert SECRET not in dumped and Settings.objects.get().key_token not in dumped


@pytest.mark.parametrize("missing", ["merchant_code", "terminal", "key_token"])
def test_it_is_ready_to_charge_only_with_the_merchant_the_terminal_and_the_key(missing):
    settings_saved()
    assert read().ready is True
    Settings.objects.update(**{missing: ""})
    assert read().ready is False


def test_a_key_the_servers_no_longer_opens_is_not_saved_and_leaves_it_not_ready(deployment):
    settings_saved()
    deployment.REDSYS_CREDENTIALS_KEY = Fernet.generate_key().decode()
    said = read()
    assert (said.key_saved, said.ready, said.key_storage_available) == (False, False, True)


def test_without_the_servers_key_it_says_keys_cannot_be_kept(deployment):
    settings_saved()
    deployment.REDSYS_CREDENTIALS_KEY = ""
    said = read()
    assert (said.key_saved, said.ready, said.key_storage_available) == (False, False, False)


@pytest.mark.parametrize(
    ("environment", "debug", "production"),
    [("prod", False, True), ("pre", False, False), ("prod", True, False), ("pre", True, False)],
)
def test_the_live_environment_and_a_test_payment_that_charges_nothing_are_productions(
    deployment, environment, debug, production
):
    deployment.ERPLORA_ENVIRONMENT, deployment.DEBUG = environment, debug
    said = read()
    assert (said.live_allowed, said.test_payments_charge) == (production, not production)


def test_whether_a_test_payment_charges_here_does_not_hang_from_the_environment_chosen(on_production):
    settings_saved(environment="live")
    said = read()
    assert (said.environment, said.test_payments_charge) == ("live", False)


@pytest.mark.parametrize("role", ["hub_manager", "hub_employee"])
def test_only_the_owner_and_the_admin_read_them(role):
    with pytest.raises(PermissionDenied):
        read(ctx_for(role))
    assert read(ctx_for("hub_owner")).ready is False


def test_each_business_reads_its_own(hub_b):
    settings_saved(table_payments=True)
    with use_hub(hub_b):
        said = read(ctx_for(scope=B))
        assert (said.merchant_code, said.key_saved, said.table_payments, said.ready) == ("", False, False, False)
    assert read().ready is True
