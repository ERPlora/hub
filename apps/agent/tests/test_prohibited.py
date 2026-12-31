"""What the agent never does: a list written by hand whose names are real operations, each with its reason."""

import pytest
from django.utils import translation
from live.operations import registry
from live.screens import on_screen

from apps.agent import prohibited

NEVER = {
    "sale.sale.complete", "sale.sale.complete_over_limit", "invoice.invoice.mark_paid", "redsys.payment.mark_paid",
    "sale.sale.refund", "redsys.refund.retry", "redsys.refund.mark_done",
    "sale.sale.void",
    "invoice.invoice.create", "invoice.invoice.create_from_sale", "invoice.invoice.rectify", "sales_order.order.deliver",
    "verifactu.record.create", "verifactu.record.transmit", "verifactu.contingency.process",
    "verifactu.representation.submit", "verifactu.certificate.upload",
    "base.api_key.create", "base.api_key.rotate", "base.pin.set", "base.approval.approve", "flow.secret.set",
    "redsys.settings.set_key",
    "email_inbox.account.connect", "email_inbox.account.update",
    "customer.health.detail", "customer.health.update",
    "base.hub.reset", "base.blueprint.export", "base.hub.dump_link",
}  # fmt: skip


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


def test_no_operation_on_a_customer_s_health_data_is_left_out():
    health = {name for name in registry if name.startswith("customer.health.") and on_screen(name)}
    assert health
    assert health <= set(prohibited.BY_OPERATION)


def test_no_operation_that_issues_or_rectifies_an_invoice_is_left_out():
    issuing = {name for name in registry if name.startswith("invoice.invoice.") and registry[name].kind == "command" and on_screen(name)}
    assert issuing - {"invoice.invoice.print"} <= set(prohibited.BY_OPERATION)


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
