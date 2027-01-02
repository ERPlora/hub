"""What the agent never does: a list written by hand whose names are real operations, each with its reason."""

import dataclasses
import re
from collections.abc import Iterator
from typing import Any

import pytest
from django.utils import translation
from live.hidden import REASONS
from live.operations import INTERNAL, Hidden, Operation, get, registry
from live.screens import on_screen

from apps.agent import prohibited
from base.assistant.tools import is_tool
from base.secret_operations import SECRET_OPERATIONS

NEVER = {
    "sale.sale.complete", "sale.sale.complete_over_limit", "invoice.invoice.mark_paid", "redsys.payment.mark_paid",
    "sale.sale.refund", "redsys.refund.retry", "redsys.refund.mark_done",
    "sale.sale.void",
    "invoice.invoice.create", "invoice.invoice.create_from_sale", "invoice.invoice.rectify", "sales_order.order.deliver",
    "verifactu.record.create", "verifactu.record.transmit", "verifactu.contingency.process",
    "verifactu.representation.submit", "verifactu.certificate.upload",
    "base.api_key.create", "base.api_key.rotate", "base.api_key.revoke", "base.pin.set", "base.person.pin_remove",
    "base.person.badge_set", "base.person.badge_remove", "base.saas_pass.create", "base.approval.approve",
    "flow.secret.set", "flow.secret.delete", "verifactu.certificate.remove", "redsys.settings.set_key",
    "redsys.settings.update", "whatsapp_inbox.channel.connect", "whatsapp_inbox.channel.disconnect",
    "email_inbox.account.connect", "email_inbox.account.update",
    "email_inbox.message.send", "email_inbox.message.retry", "email_inbox.draft.send", "email_inbox.draft.send_now",
    "email_inbox.draft.schedule", "sale.email.send", "invoice.email.send", "invoice.quote_email.send",
    "customer.health.detail", "customer.health.update",
    "agent.settings.update",
    "base.hub.reset", "base.blueprint.export", "base.hub.dump_link",
}  # fmt: skip


#: The names of a datum that lets somebody in.
CREDENTIAL = re.compile(r"(^|_)(pin|badge|password|passphrase|secret|token|p12)(_|$)")


def is_hidden(op: Operation) -> bool:
    """Whether a person does it on a screen and the assistant does not, in whatever way it says so."""
    return on_screen(op.name) and not is_tool(op)


def is_sensitive(op: Operation) -> bool:
    if isinstance(hidden := op.ai_spec(), Hidden):
        return hidden.reason != "system"
    return any(CREDENTIAL.search(name) for schema in (op.input, op.output) for name in texts(schema.model_json_schema()))


def texts(schema: Any) -> Iterator[str]:
    """The names of the data of ``schema`` that are a text, at any depth."""
    if isinstance(schema, list):
        for inner in schema:
            yield from texts(inner)
    elif isinstance(schema, dict):
        for name, said in schema.get("properties", {}).items():
            if any(kind.get("type") == "string" for kind in [said, *said.get("anyOf", [])]):
                yield name
        for inner in schema.values():
            yield from texts(inner)


def entries():
    return [entry for group in prohibited.GROUPS for entry in group.entries]


def test_every_name_of_the_list_is_an_operation_somebody_can_call():
    named = [name for entry in entries() for name in entry.operations]
    assert [name for name in named if name not in registry] == []
    assert [name for name in named if not on_screen(name)] == []


def test_no_operation_is_in_the_list_twice():
    named = [name for entry in entries() for name in entry.operations]
    assert len(named) == len(set(named))


def test_what_the_platform_forbids_is_in_the_list():
    assert NEVER - set(prohibited.BY_OPERATION) == set()


def test_no_operation_that_makes_changes_shows_or_deletes_a_secret_is_left_out():
    assert set(SECRET_OPERATIONS) - set(prohibited.BY_OPERATION) == set()


def test_no_operation_on_a_customer_s_health_data_is_left_out():
    health = {name for name in registry if name.startswith("customer.health.") and on_screen(name)}
    assert health
    assert health <= set(prohibited.BY_OPERATION)


def test_no_operation_that_issues_or_rectifies_an_invoice_is_left_out():
    issuing = {name for name in registry if name.startswith("invoice.invoice.") and registry[name].kind == "command" and on_screen(name)}
    assert issuing - {"invoice.invoice.print"} <= set(prohibited.BY_OPERATION)


def test_what_the_assistant_does_not_do_because_it_handles_a_credential_is_in_the_list():
    sensitive = {name for name, op in registry.items() if is_hidden(op) and is_sensitive(op)}
    assert sensitive - set(prohibited.BY_OPERATION) == set()
    assert {"base.pin.set", "base.api_key.create", "verifactu.certificate.upload"} <= sensitive


@pytest.mark.parametrize(
    "ai", [INTERNAL, {"description": "Not an assistant tool: the screen's."}, {"description": "System only: a task."}]
)
def test_one_with_a_credential_is_found_however_it_is_hidden(ai):
    assert is_hidden(dataclasses.replace(get("base.pin.set"), ai=ai))
    assert is_sensitive(dataclasses.replace(get("base.pin.set"), ai=ai))


@pytest.mark.parametrize("reason", REASONS)
def test_one_that_says_a_reason_is_sensitive_unless_it_is_the_platform_s_own(reason):
    op = dataclasses.replace(get("demo.item.create"), ai=Hidden(reason=reason))
    assert is_hidden(op)
    assert is_sensitive(op) is (reason != "system")


@pytest.mark.parametrize("language", ["en", "es"])
def test_each_group_and_entry_says_what_it_is_and_why(language):
    with translation.override(language):
        for group in prohibited.GROUPS:
            assert str(group.title) and group.entries
        for entry in entries():
            assert str(entry.title) and str(entry.reason).endswith(".")


def test_the_keys_of_the_groups_are_unique():
    keys = [group.key for group in prohibited.GROUPS]
    assert len(keys) == len(set(keys))
