"""What the MCP door keeps from every client: the secrets, what the agent never does, emptying the business and taking a
copy of its data."""

import pytest
from live.operations import registry

from apps.agent.prohibited import BY_OPERATION
from base.assistant.tools import NOT_FROM_CHAT
from base.secret_operations import SECRET_OPERATIONS
from base.tests.test_secret_operations import NO_SECRET
from config.mcp_never import NEVER


def test_it_is_all_the_secrets_and_all_the_assistant_and_the_agent_never_do():
    assert NEVER >= SECRET_OPERATIONS.keys() | NOT_FROM_CHAT.keys() | BY_OPERATION.keys()


def test_no_operation_it_serves_has_a_datum_named_like_a_secret():
    """The ones with a secret are all in the list (``test_secret_operations``); nor is one of its exceptions served."""
    assert [name for name, _ in NO_SECRET if registry[name].expose_api and name not in NEVER] == []


@pytest.mark.parametrize(
    "name",
    [
        "base.pin.set", "base.api_key.revoke", "verifactu.certificate.upload", "redsys.settings.update",
        "flow.secret.delete", "whatsapp_inbox.channel.connect", "email_inbox.account.connect", "base.hub.reset",
        "base.blueprint.export", "base.hub.dump_link", "sale.sale.complete", "sale.sale.refund",
        "verifactu.record.transmit", "email_inbox.message.send", "invoice.email.send",
    ],
)
def test_what_is_kept_out_by_name(name):
    assert name in NEVER
