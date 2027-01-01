"""The Hub's assistant and Redsys: it reads and changes the settings, and it is never offered nor runs saving the secret
key, whose value it neither asks for nor repeats; nor may an automation save it, which would keep the key in its step."""

import json
import logging

import pytest
from live import assistant as shared
from live.operations import get

from apps.flow.queries import catalog as automations
from apps.redsys.models import Settings
from base import assistant
from base import cards
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.assistant_context import asked, offered, owner_of_a, turn

from .conftest import SECRET, A, settings_saved

__all__ = ["in_business_a"]

pytestmark = HUB_DB

SET_KEY = "redsys.settings.set_key"
SETTINGS_TOOLS = ["redsys.settings.get"]
#: What changes the settings: a person does it in Redsys › Settings, never the assistant.
CHANGES = ("redsys.settings.update", SET_KEY)
TOOLS = [
    "redsys.payment.list", "redsys.payment.mark_not_paid", "redsys.payment.mark_paid", "redsys.payment.print_receipt",
    "redsys.refund.mark_done", "redsys.refund.retry", *SETTINGS_TOOLS,
]  # fmt: skip


@pytest.fixture
def owner(make_user):
    return owner_of_a(make_user)


def call(name: str, arguments: dict) -> dict:
    return {"call_id": "c1", "name": shared.tool_name(name), "arguments": json.dumps(arguments)}


def test_the_owners_tools_read_the_settings_and_the_payments_and_never_change_the_settings(owner):
    tools = assistant.tools.catalog(owner)
    assert sorted(name for name, op in tools.items() if op.app_label == "redsys") == TOOLS
    assert not any(assistant.tools.is_tool(get(name)) for name in CHANGES)
    for language in ("es", "en"):
        said = {"es": "guarda la clave secreta de Redsys", "en": "save the Redsys secret key"}[language]
        assert shared.tool_name(SET_KEY) not in offered(owner, {"role": "user", "content": said})


def test_asked_for_by_name_it_does_not_run_and_nothing_repeats_the_key(owner, caplog):
    caplog.set_level(logging.DEBUG)
    write = call(SET_KEY, {"key": SECRET})
    messages = [{"role": "user", "content": "guarda la clave de Redsys"}, asked(write)]
    for decision in (None, {"call_id": "c1", "accepted": True, "typed": "CONFIRMAR"}):
        plan = turn(owner, messages, [write], decision)
        assert plan["confirm"] is None
        assert [done["outcome"] for done in plan["executed"]] == ["refused"]
        [answer] = plan["append"]
        assert json.loads(answer["content"])["error"]["code"] == "not_available"
        # The model's own call is the conversation the browser already holds: what the Hub adds never repeats it.
        assert SECRET not in json.dumps([plan["append"], plan["executed"]], ensure_ascii=False)
    assert Settings.objects.count() == 0 and SECRET not in caplog.text


def test_a_key_put_among_the_settings_is_refused_and_not_repeated(owner, caplog):
    caplog.set_level(logging.DEBUG)
    outcome = assistant.tools.run(owner, get("redsys.settings.update"), json.dumps({"key": SECRET}))
    assert outcome.outcome != "ok"
    assert SECRET not in json.dumps(outcome.content) and SECRET not in caplog.text
    assert Settings.objects.count() == 0


def test_what_the_assistant_reads_never_carries_the_key(owner):
    settings_saved(table_payments=True)
    outcome = assistant.tools.run(owner, get("redsys.settings.get"), "{}")
    assert outcome.outcome == "ok" and "999008881" in outcome.content
    assert SECRET not in outcome.content and Settings.objects.get().key_token not in outcome.content


def test_the_model_is_told_where_the_key_is_typed():
    told = shared.description(get("redsys.settings.get"))
    assert "key" in told and "Settings" in told


def test_the_card_of_a_change_names_each_datum_as_the_screen_does():
    card = cards.card(
        get("redsys.settings.update"),
        {"merchant_code": "999008881", "terminal": "001", "environment": "live", "table_payments": True},
        "es",
    )
    assert (card["risk"], card["blocked"]) == ("normal", False)
    assert [(field["label"], field["value"]) for field in card["fields"]] == [
        ("Código de comercio", "999008881"),
        ("Terminal", "001"),
        ("Entorno", "Real"),
        ("Pagar la cuenta desde la mesa", True),
    ]


def test_an_automation_may_read_and_change_the_settings_but_never_save_the_key():
    offered = automations.ask_first_catalog(A)
    assert {"redsys.settings.get", "redsys.settings.update"} <= set(offered)
    assert SET_KEY not in offered and SET_KEY not in automations.catalog_operations(A)
