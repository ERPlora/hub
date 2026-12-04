"""Fixtures of the Redsys tests: every test with the database runs inside business A's own database (``hub_a``), as
production does; business B (``hub_b``) has its own beside it."""

import uuid

from apps.redsys.models import Payment, Refund
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tenancy.tests.concurrency import hub_staff

__all__ = ["HUB_DB", "hub_staff", "in_business_a"]


def make_payment(order_number: str = "261200000001", **more) -> Payment:
    """A payment of 25,50 € of «Mesa 4» on Redsys's public test merchant, started and not confirmed yet."""
    given = {"order_id": uuid.uuid7(), "title": "Mesa 4", "amount": 2550, "merchant_code": "999008881", "terminal": "001"}
    return Payment.objects.create(order_number=order_number, environment="test", **given | more)


def make_refund(payment: Payment, **more) -> Refund:
    """5,00 € of ``payment`` to give back because its sale was refunded in Sales."""
    return Refund.objects.create(payment=payment, **{"amount": 500, "reason": Refund.Reason.REFUNDED} | more)
