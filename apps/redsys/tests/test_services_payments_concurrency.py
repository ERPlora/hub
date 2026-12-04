"""Phones of the same table paying its check at once (REDSYS-F03, REDSYS-F06): each tap is an attempt of its own with
its own order number, and none waits for another's payment nor locks the check; the counter's locked row numbers them
one after another."""

import pytest

from apps.redsys.models import OrderCounter, Payment
from base.tenancy.tests.concurrency import at_once

from .conftest import HUB_DB_COMMITTED, open_check, run, settings_saved, visitor

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("factory_data", "plan_with_room")]

PHONES = 4


def test_phones_paying_the_same_check_at_once_get_an_attempt_and_a_number_each():
    settings_saved(table_payments=True)
    order = open_check(250)
    data = {"order_id": str(order.id), "version": 1, "return_path": "/p/a/order/K7P2XQ"}

    def tap():
        return run("redsys.payment.start", data, visitor()).id

    # The business has numbered before: the phones meet at the counter's row, not at making it.
    first = tap()
    started = at_once(*[tap] * PHONES)
    assert sorted([first, *started]) == sorted(Payment.objects.values_list("id", flat=True))
    numbers = sorted(number[4:] for number in Payment.objects.values_list("order_number", flat=True))
    assert numbers == [f"{position:08d}" for position in range(1, PHONES + 2)]
    assert OrderCounter.objects.get().last == PHONES + 1
