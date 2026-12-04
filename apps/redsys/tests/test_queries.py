"""Redsys's reads: importing its queries registers each of them, with who may run it and whether an API key reaches it."""

from live.operations import registry

from apps.redsys import queries
from apps.redsys.apps import CHANGE_PAYMENT, MANAGE_SETTINGS, PAY, VIEW_PAYMENT


def test_its_reads_who_may_run_them_and_which_an_api_key_reaches():
    reads = {name: op for name, op in registry.items() if op.app_label == "redsys" and op.kind == "query"}
    assert {name: (op.permission, op.expose_api) for name, op in reads.items()} == {
        "redsys.settings.get": (MANAGE_SETTINGS, True),
        "redsys.payment.offer": (PAY, False),
        "redsys.payment.status": (PAY, False),
        "redsys.payment.list": (VIEW_PAYMENT, False),
        "redsys.payment.get": (VIEW_PAYMENT, False),
        "redsys.payment.count_to_print": (VIEW_PAYMENT, False),
        "redsys.payment.receipt": (VIEW_PAYMENT, False),
        "redsys.refund.count_pending": (CHANGE_PAYMENT, False),
        "redsys.refund.get": (VIEW_PAYMENT, False),
    }
    modules = {
        queries.settings.__name__,
        queries.payments.__name__,
        queries.listing.__name__,
        queries.receipts.__name__,
        queries.refunds.__name__,
    }
    assert {op.fn.__module__ for op in reads.values()} == modules
