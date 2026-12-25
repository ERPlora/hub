"""What a record keeps of the attempt that made it (``base.attempts``): sent again with its key, the attempt finds that
record and makes no other; its key with other content is refused by whoever keeps the record."""

import pytest
from django.db import IntegrityError
from live.errors import Conflict
from ninja import Schema

from apps.sales_order.models import SalesOrder
from base.attempt_key import AttemptIn
from base.attempts import attempt_of, done_before, saved_once
from base.tenancy.tests.business import HUB_DB, in_business_a

__all__ = ["in_business_a"]

pytestmark = HUB_DB
KEY = "order-2026-abc"


class OrderIn(AttemptIn, Schema):
    note: str = ""


def reused(order: SalesOrder) -> Conflict:
    return Conflict(f"Already made: {order.number}", code="test.attempt_key_reused")


def again(**data) -> SalesOrder | None:
    return done_before(OrderIn(**data), lambda key: SalesOrder.objects.filter(attempt_key=key).first(), reused)


@pytest.fixture
def order(in_business_a) -> SalesOrder:
    made = attempt_of(OrderIn(attempt_key=KEY, note="At noon"))
    return SalesOrder.objects.create(
        number="P-2026-0001", customer_id="0190c5a0-0000-7000-8000-000000000001", delivery_date="2026-12-11", **made
    )


def test_a_write_without_a_key_keeps_nothing_and_finds_nothing(order):
    assert attempt_of(OrderIn(note="At noon")) == {}
    assert again(note="At noon") is None


def test_the_same_attempt_finds_what_it_made(order):
    assert again(attempt_key=KEY, note="At noon") == order


def test_another_key_finds_nothing(order):
    assert again(attempt_key="order-2026-xyz", note="At noon") is None


def test_its_key_with_other_content_is_refused_naming_what_it_made(order):
    with pytest.raises(Conflict) as refused:
        again(attempt_key=KEY, note="At nine")
    assert (refused.value.code, refused.value.message) == ("test.attempt_key_reused", "Already made: P-2026-0001")


def another(number: str, **data) -> SalesOrder:
    made = attempt_of(OrderIn(**data))
    return SalesOrder(number=number, customer_id="0190c5a0-0000-7000-8000-000000000001", delivery_date="2026-12-11", **made)


def test_a_record_saved_once_is_the_one_kept(in_business_a):
    new = another("P-2026-0002", attempt_key=KEY)
    assert saved_once(new, lambda: again(attempt_key=KEY), SalesOrder.save) == (new, True)
    assert SalesOrder.objects.get() == new


def test_the_same_attempt_kept_meanwhile_gives_the_one_it_made(order):
    twin = another("P-2026-0002", attempt_key=KEY, note="At noon")
    assert saved_once(twin, lambda: again(attempt_key=KEY, note="At noon"), SalesOrder.save) == (order, False)
    assert SalesOrder.objects.count() == 1


def test_a_refusal_that_is_not_of_the_attempt_goes_on(order):
    clash = another(order.number, attempt_key="order-2026-xyz")
    with pytest.raises(IntegrityError):
        saved_once(clash, lambda: again(attempt_key="order-2026-xyz"), SalesOrder.save)
