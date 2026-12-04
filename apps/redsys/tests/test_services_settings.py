"""Saving the settings (``redsys.settings.update``) and the secret key (``redsys.settings.set_key``): REDSYS-F01 and
REDSYS-F02. A save changes only what it sends, records its event, and the key is kept sealed and never said again."""

import json
import logging
import traceback

import pydantic
import pytest
from cryptography.fernet import Fernet
from live.errors import Conflict, InvalidPayload, PermissionDenied
from live.models import OutboxEvent
from live.operations import get

from apps.redsys import signing_key
from apps.redsys.models import Payment, Settings
from base.tenancy.context import use_hub

from .conftest import DETAILS, HUB_DB, SECRET, B, ctx_for, make_payment, run, settings_saved

pytestmark = HUB_DB

OTHER = "Mk9m98IfEblmPfrpsawt7BmxObt98Jev"


def update(data: dict, ctx=None):
    return run("redsys.settings.update", data, ctx)


def set_key(key: str = SECRET, ctx=None):
    return run("redsys.settings.set_key", {"key": key}, ctx)


def said_events() -> list[dict]:
    return list(OutboxEvent.objects.filter(name="redsys.settings.updated").values_list("payload", flat=True))


# ── The settings but the key ─────────────────────────────────────────────────────────────────────────────────────


def test_a_save_changes_only_what_it_sends_and_says_what_changed():
    update(DETAILS)
    said = update({"terminal": "002"}, ctx_for(actor="Ana"))
    assert (said.merchant_code, said.terminal) == ("999008881", "002")
    row = Settings.objects.get()
    assert (row.terminal, row.updated_by) == ("002", "Ana")
    assert said_events() == [{"fields": ["merchant_code", "terminal"]}, {"fields": ["terminal"]}]


@pytest.mark.parametrize("sent", [{}, {"terminal": "001"}, {"environment": "test", "table_payments": False}])
def test_a_save_that_changes_nothing_says_nothing(sent):
    update(DETAILS, ctx_for(actor="Ana"))
    update(sent, ctx_for(actor="Bea"))
    assert Settings.objects.get().updated_by == "Ana"
    assert said_events() == [{"fields": ["merchant_code", "terminal"]}]


def test_the_details_are_kept_without_the_spaces_around_them_and_as_long_as_redsyss():
    update({"merchant_code": " 999008881 ", "terminal": "\t1\n"})
    row = Settings.objects.get()
    assert (row.merchant_code, row.terminal) == ("999008881", "1")
    for wrong in ({"merchant_code": "9" * 10}, {"terminal": "0001"}, {"environment": "real"}):
        with pytest.raises(pydantic.ValidationError):
            update(wrong)


def test_the_live_environment_is_chosen_on_production_only(deployment):
    with pytest.raises(InvalidPayload) as refused:
        update(DETAILS | {"environment": "live"})
    assert (refused.value.code, set(refused.value.fields)) == ("invalid_payload", {"environment"})
    assert (Settings.objects.filter(merchant_code__gt="").count(), said_events()) == (0, [])
    deployment.ERPLORA_ENVIRONMENT = "prod"
    assert update({"environment": "live"}).environment == "live"
    assert update({"environment": "test"}).environment == "test"


def test_the_live_environment_is_refused_with_debug_whatever_the_deployment_says(on_production):
    on_production.DEBUG = True
    with pytest.raises(InvalidPayload):
        update({"environment": "live"})


@pytest.mark.parametrize("missing", ["merchant_code", "terminal", "key"])
def test_paying_from_the_table_is_not_turned_on_without_every_detail(missing):
    if missing != "key":
        set_key()
    update({name: value for name, value in DETAILS.items() if name != missing})
    with pytest.raises(Conflict) as refused:
        update({"table_payments": True})
    assert (refused.value.code, set(refused.value.fields)) == ("redsys.terminal_details_missing", {"table_payments"})
    assert Settings.objects.get().table_payments is False
    assert {"fields": ["table_payments"]} not in said_events()


def test_paying_from_the_table_is_turned_on_and_off_with_every_detail():
    assert settings_saved(table_payments=True).table_payments is True
    assert update({"table_payments": False}).table_payments is False
    assert said_events()[-1] == {"fields": ["table_payments"]}


def test_the_details_and_the_switch_may_come_in_the_same_save():
    set_key()
    assert update(DETAILS | {"table_payments": True}).table_payments is True


@pytest.mark.parametrize("emptied", ["merchant_code", "terminal"])
def test_a_detail_is_not_emptied_while_tables_pay(emptied):
    settings_saved(table_payments=True)
    with pytest.raises(Conflict) as refused:
        update({emptied: ""})
    assert refused.value.code == "redsys.terminal_details_missing"
    assert getattr(Settings.objects.get(), emptied) == DETAILS[emptied]
    assert update({emptied: "", "table_payments": False}).table_payments is False


def test_a_key_the_server_cannot_open_never_keeps_the_payment_from_being_turned_off(deployment):
    settings_saved(table_payments=True)
    deployment.REDSYS_CREDENTIALS_KEY = Fernet.generate_key().decode()
    assert update({"table_payments": False}).table_payments is False


def test_the_settings_change_with_payments_half_way_and_each_keeps_those_it_started_with(on_production):
    settings_saved(table_payments=True)
    started = make_payment()
    set_key(OTHER)
    update({"merchant_code": "123456789", "terminal": "009", "environment": "live"})
    kept = Payment.objects.get(pk=started.pk)
    assert (kept.merchant_code, kept.terminal, kept.environment, kept.status) == (
        "999008881", "001", "test", Payment.Status.UNCONFIRMED,
    )  # fmt: skip


# ── The secret key ───────────────────────────────────────────────────────────────────────────────────────────────


def test_the_key_is_kept_sealed_and_never_said_again(caplog):
    caplog.set_level(logging.DEBUG)
    said = set_key(ctx=ctx_for(actor="Ana"))
    row = Settings.objects.get()
    assert (said.key_saved, row.updated_by) == (True, "Ana")
    assert signing_key.of(row).get_secret_value() == SECRET
    assert said_events() == [{"fields": ["key"]}]
    for copy in (said.model_dump_json(), row.key_token, json.dumps(said_events()), caplog.text):
        assert SECRET not in copy
    assert row.key_token not in said.model_dump_json() and row.key_token not in caplog.text


def test_another_key_takes_the_place_of_the_one_before_and_leaves_the_rest():
    settings_saved(table_payments=True)
    said = set_key(OTHER)
    assert signing_key.of(Settings.objects.get()).get_secret_value() == OTHER
    assert (said.merchant_code, said.table_payments, said.ready) == ("999008881", True, True)


def test_the_key_is_kept_without_the_spaces_it_was_pasted_with():
    set_key(f"  {SECRET}\n")
    assert signing_key.of(Settings.objects.get()).get_secret_value() == SECRET


@pytest.mark.parametrize("key", ["", "   ", SECRET * 40, 12345678901234, ["sq7HjrUOBfKmC576ILgskD5srU870gJ7"]])
def test_a_key_refused_is_never_repeated_and_keeps_the_one_there_was(key):
    set_key(OTHER)
    with pytest.raises(pydantic.ValidationError) as refused:
        run("redsys.settings.set_key", {"key": key})
    said = str(refused.value) + repr(refused.value) + "".join(traceback.format_exception(refused.value))
    assert SECRET not in said and "12345678901234" not in said
    assert signing_key.of(Settings.objects.get()).get_secret_value() == OTHER


@pytest.mark.parametrize("operation", ["redsys.settings.set_key", "redsys.settings.update"])
def test_a_key_sent_under_another_name_is_refused_without_being_repeated(operation):
    with pytest.raises(pydantic.ValidationError) as refused:
        run(operation, {"secret_key": SECRET})
    assert refused.value.errors()[0]["type"] in ("missing", "extra_forbidden")
    assert SECRET not in str(refused.value)
    assert Settings.objects.count() == 0


def test_what_was_sent_never_shows_the_key_where_it_is_printed():
    sent = get("redsys.settings.set_key").input.model_validate({"key": SECRET})
    assert SECRET not in f"{sent!r}{sent}{sent.model_dump()}{sent.model_dump_json()}"


@pytest.mark.parametrize("server_key", ["", "not a fernet key"])
def test_without_the_servers_key_nothing_is_kept_and_it_says_so(deployment, server_key):
    deployment.REDSYS_CREDENTIALS_KEY = server_key
    with pytest.raises(Conflict) as refused:
        set_key()
    assert refused.value.code == "redsys.key_storage_unavailable"
    assert (Settings.objects.filter(key_token__gt="").count(), said_events()) == (0, [])
    # What the automations seal with is never taken in its place.
    deployment.FLOW_SECRETS_KEY = Fernet.generate_key().decode()
    with pytest.raises(Conflict):
        set_key()


# ── Who, and whose ───────────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("role", ["hub_manager", "hub_employee"])
def test_only_the_owner_and_the_admin_change_them(role):
    for change in (lambda: update(DETAILS, ctx_for(role)), lambda: set_key(ctx=ctx_for(role))):
        with pytest.raises(PermissionDenied):
            change()
    assert (Settings.objects.count(), said_events()) == (0, [])


@pytest.mark.parametrize("name", ["redsys.settings.update", "redsys.settings.set_key"])
def test_a_cut_of_the_database_may_run_them_again(name):
    assert get(name).repeatable is True


def test_each_business_keeps_its_own(hub_b):
    settings_saved(table_payments=True)
    with use_hub(hub_b):
        in_b = ctx_for(scope=B)
        set_key(OTHER, in_b)
        update({"merchant_code": "111111111"}, in_b)
        row = Settings.objects.get()
        assert (row.merchant_code, row.terminal, row.table_payments) == ("111111111", "", False)
        assert signing_key.of(row).get_secret_value() == OTHER
        assert said_events() == [{"fields": ["key"]}, {"fields": ["merchant_code"]}]
    row = Settings.objects.get()
    assert (row.merchant_code, row.table_payments) == ("999008881", True)
    assert signing_key.of(row).get_secret_value() == SECRET
    assert said_events() == [{"fields": ["key"]}, {"fields": ["merchant_code", "table_payments", "terminal"]}]
