"""Redsys's writes: importing its services registers each of them, with who may run it and whether an API key reaches
it. The secret key is never an API key's to save."""

from live.operations import registry

from apps.redsys import services
from apps.redsys.apps import CHANGE_PAYMENT, MANAGE_SETTINGS, NOTIFY, PAY, VIEW_PAYMENT
from apps.redsys.services.refund_sending import SYSTEM


def test_its_writes_who_may_run_them_and_which_an_api_key_reaches():
    writes = {name: op for name, op in registry.items() if op.app_label == "redsys" and op.kind == "command"}
    assert {name: (op.permission, op.expose_api) for name, op in writes.items()} == {
        "redsys.settings.update": (MANAGE_SETTINGS, True),
        "redsys.settings.set_key": (MANAGE_SETTINGS, False),
        "redsys.payment.start": (PAY, False),
        "redsys.payment.notify": (NOTIFY, False),
        "redsys.payment.print_receipt": (VIEW_PAYMENT, False),
        "redsys.payment.mark_paid": (CHANGE_PAYMENT, False),
        "redsys.payment.mark_not_paid": (CHANGE_PAYMENT, False),
        "redsys.refund.request": (SYSTEM, False),
        "redsys.refund.claim": (SYSTEM, False),
        "redsys.refund.record": (SYSTEM, False),
        "redsys.refund.retry": (CHANGE_PAYMENT, False),
        "redsys.refund.mark_done": (CHANGE_PAYMENT, False),
    }
    modules = {
        services.settings.__name__,
        services.payments.__name__,
        services.notices.__name__,
        services.receipts.__name__,
        services.decisions.__name__,
        services.refunds.__name__,
        services.refund_sending.__name__,
        services.refund_decisions.__name__,
    }
    assert {op.fn.__module__ for op in writes.values()} == modules
