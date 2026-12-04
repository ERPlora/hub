"""Fixtures of the Redsys tests: every test with the database runs inside business A's own database (``hub_a``), as
production does; business B (``hub_b``) has its own beside it. Redsys's live environment is never at hand: a test that
needs the production deployment asks for ``on_production``."""

import uuid

import pytest
from cryptography.fernet import Fernet
from live.context import OperationContext

from apps.redsys.apps import PAY
from apps.redsys.models import Payment, Refund
from apps.sale.tests.conftest import ctx_for, make_user, run
from base.tenancy.tests.business import HOST, HUB_DB, HUB_DB_COMMITTED, A, B, factory_data, in_business_a
from base.tenancy.tests.concurrency import hub_staff, plan_with_room

__all__ = [
    "A", "B", "HOST", "HUB_DB", "HUB_DB_COMMITTED", "ctx_for", "factory_data", "hub_staff", "in_business_a",
    "make_user", "plan_with_room", "run",
]

#: The key Redsys publishes for its test merchant, as a business's own: never to be read anywhere but by signing.
SECRET = "sq7HjrUOBfKmC576ILgskD5srU870gJ7"
DETAILS = {"merchant_code": "999008881", "terminal": "001"}


@pytest.fixture(autouse=True)
def deployment(settings):
    """Pre-production, and a server key that seals what the business keeps."""
    settings.ERPLORA_ENVIRONMENT, settings.DEBUG = "pre", False
    settings.REDSYS_CREDENTIALS_KEY = Fernet.generate_key().decode()
    return settings


@pytest.fixture
def on_production(deployment):
    deployment.ERPLORA_ENVIRONMENT = "prod"
    return deployment


def settings_saved(**more):
    """The settings with the test merchant's details and its key saved, and ``more`` changed."""
    run("redsys.settings.set_key", {"key": SECRET})
    return run("redsys.settings.update", DETAILS | more)


def make_payment(order_number: str = "261200000001", **more) -> Payment:
    """A payment of 25,50 € of «Mesa 4» on Redsys's public test merchant, started and not confirmed yet."""
    given = {"order_id": uuid.uuid7(), "title": "Mesa 4", "amount": 2550, "merchant_code": "999008881", "terminal": "001"}
    return Payment.objects.create(order_number=order_number, environment="test", **given | more)


def make_refund(payment: Payment, **more) -> Refund:
    """5,00 € of ``payment`` to give back because its sale was refunded in Sales."""
    return Refund.objects.create(payment=payment, **{"amount": 500, "reason": Refund.Reason.REFUNDED} | more)


def visitor(scope=A, language: str = "es") -> OperationContext:
    """Whoever opens a table's page, as Online orders hands them to Redsys: nobody signed in, with ``redsys.pay``
    alone."""
    return OperationContext(scope=scope, actor=None, permissions=frozenset({PAY}), language=language)


def open_check(*prices: int, label: str = "Mesa 4", ctx=None, **line):
    """An open check of Sales titled ``label``, with a drink at each of ``prices`` (cents, VAT included)."""
    lines = [
        {"name": f"Drink {number}", "unit_price": price, "tax_category_key": "restaurant.drink", **line}
        for number, price in enumerate(prices, start=1)
    ]
    return run("sale.order.open", {"label": label, "open_lines": lines}, ctx)
