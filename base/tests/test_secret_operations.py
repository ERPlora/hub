"""The operations that make, change, show or delete a secret (``base.secret_operations``): every operation that takes or
gives one is in the list, and each is done on a screen of its own app."""

import re

import pytest
from live.meta import all_live_app_configs
from live.operations import registry
from live.screens import on_screen

from base.assistant.tools import is_tool
from base.platform_screens import SCREENS
from base.secret_operations import SECRET_OPERATIONS

#: How a datum that is a secret is called.
SECRET = re.compile(
    r"(^|_)(password|passphrase|pin|secret|token|credential|badge|grant|p12|pfx|private_key|api_key|signature)(_base64)?$",
    re.IGNORECASE,
)
#: Named like a secret, and none: whether there is one, and whether who asks may change it.
NO_SECRET = {
    ("base.person.detail", "set_badge"), ("base.person.detail", "remove_pin"), ("base.profile.get", "has_pin"),
    ("base.profile.update", "has_pin"),
    ("base.access.door", "pin"), ("base.access.faces", "pin"), ("base.person.list", "badge"),
    ("base.person.list", "pin"), ("base.person.detail", "badge"), ("base.person.detail", "pin"),
    ("base.operation.words", "secret"),
    # A customer's own link to their booking, made by the booking itself on the public page.
    ("online_booking.public.book", "token"), ("online_booking.public.booking", "token"),
    ("online_booking.public.cancel", "token"),
    # The PIN or the badge of whoever approves, typed in the dialog the action itself opens: it checks a secret and
    # makes none. No model approves: the agent has it prohibited and the assistant's card opens that same dialog.
    ("base.approval.approve", "pin"), ("base.approval.approve", "badge"), ("base.approval.approve", "token"),
}  # fmt: skip

DECIDED = [
    "base.pin.set", "base.person.pin_remove", "base.person.badge_set", "base.person.badge_remove",
    "base.saas_pass.create", "base.api_key.create", "base.api_key.rotate", "base.api_key.revoke",
    "flow.secret.set", "flow.secret.delete", "verifactu.certificate.upload", "verifactu.certificate.remove",
    "redsys.settings.set_key", "redsys.settings.update", "printing.printer.read_sheet",
    "email_inbox.account.connect", "email_inbox.account.update", "email_inbox.account.disconnect",
    "whatsapp_inbox.channel.connect", "whatsapp_inbox.channel.disconnect",
]  # fmt: skip


def _secrets(schema: object) -> set[str]:
    """The data of ``schema`` named like a secret or kept as one (``format: password``)."""
    found: set[str] = set()
    if isinstance(schema, list):
        for one in schema:
            found |= _secrets(one)
    elif isinstance(schema, dict):
        properties = schema.get("properties")
        if isinstance(properties, dict):
            found |= {name for name, one in properties.items() if SECRET.search(name) or "'password'" in str(one)}
        for one in schema.values():
            found |= _secrets(one)
    return found


def _with_secrets(name: str) -> set[str]:
    op = registry[name]
    told = [op.input.model_json_schema(mode="validation"), op.output.model_json_schema(mode="serialization")]
    return {datum for datum in _secrets(told) if (name, datum) not in NO_SECRET}


def _reachable(name: str) -> bool:
    """Whether somebody other than the system calls it: it has a route, or the assistant has it as a tool."""
    return on_screen(name) or is_tool(registry[name])


def test_every_operation_that_takes_or_gives_a_secret_is_in_the_list():
    with_secrets = {name: data for name in registry if _reachable(name) and (data := _with_secrets(name))}
    assert {"base.pin.set", "verifactu.certificate.upload", "base.api_key.create"} <= with_secrets.keys()
    assert {name: data for name, data in with_secrets.items() if name not in SECRET_OPERATIONS} == {}


def test_every_exception_names_a_datum_named_like_a_secret():
    assert [(name, datum) for name, datum in NO_SECRET if datum not in _secrets_of(name)] == []


def _secrets_of(name: str) -> set[str]:
    op = registry[name]
    return _secrets([op.input.model_json_schema(mode="validation"), op.output.model_json_schema(mode="serialization")])


@pytest.mark.parametrize("name", DECIDED)
def test_what_is_decided_by_name_is_in_the_list(name):
    assert name in SECRET_OPERATIONS


def test_every_name_of_the_list_is_an_operation_a_person_does_on_a_screen():
    assert [name for name in SECRET_OPERATIONS if name not in registry] == []
    assert [name for name in SECRET_OPERATIONS if not on_screen(name)] == []


def test_each_is_done_on_a_screen_of_its_own_app():
    platform = {tab.path for tab in SCREENS}
    navigation = {
        config.label: {nav.path for nav in getattr(config, "navigation", None) or []} for config in all_live_app_configs()
    }
    elsewhere = {
        name: path
        for name, path in SECRET_OPERATIONS.items()
        if path not in (platform if name.startswith("base.") else navigation.get(name.split(".", 1)[0], set()))
    }
    assert elsewhere == {}
