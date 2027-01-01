"""What the MCP door keeps from every client: no operation that makes, changes, shows or deletes a secret, nor the ones
that empty the business or take a copy of its data."""

import re

import pytest
from live.operations import registry

from apps.agent.prohibited import BY_OPERATION
from base.mcp_tools import tools
from config.mcp_never import NEVER, SECRETS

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
    # What the bank and the payment page sign of one payment, never the key they sign with.
    ("redsys.payment.start", "Ds_Signature"), ("redsys.payment.notify", "Ds_Signature"),
}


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


def test_every_operation_with_a_secret_is_kept_out():
    with_secrets = {name: data for name in registry if (data := _with_secrets(name))}
    assert {"base.pin.set", "verifactu.certificate.upload", "base.api_key.create"} <= with_secrets.keys()
    assert {name: data for name, data in with_secrets.items() if name not in NEVER} == {}


def test_no_answer_served_by_the_door_gives_a_secret():
    served = {route.operation for route in tools().values()} - NEVER
    assert served
    shown = {name: _secrets(registry[name].output.model_json_schema(mode="serialization")) for name in served}
    assert {name: data for name, data in shown.items() if data} == {}


@pytest.mark.parametrize(
    "name",
    [
        "base.pin.set", "base.person.pin_remove", "base.api_key.create", "base.api_key.rotate", "base.api_key.revoke",
        "verifactu.certificate.upload", "verifactu.certificate.remove", "redsys.settings.set_key",
        "redsys.settings.update", "flow.secret.set", "flow.secret.delete", "whatsapp_inbox.channel.connect",
        "email_inbox.account.connect", "base.hub.reset", "base.blueprint.export", "base.hub.dump_link",
        "sale.sale.complete", "sale.sale.refund", "verifactu.record.transmit", "email_inbox.message.send", "invoice.email.send",
    ],
)
def test_what_is_kept_out_by_name(name):
    assert name in NEVER


def test_what_the_agent_never_does_is_kept_out_too():
    assert BY_OPERATION.keys() <= NEVER


def test_every_secret_listed_is_an_operation():
    assert SECRETS <= registry.keys()
