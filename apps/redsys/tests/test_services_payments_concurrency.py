"""Phones of the same table paying its check at once (REDSYS-F03, REDSYS-F06): each tap is an attempt of its own with
its own order number, and none waits for another's payment nor locks the check; the counter's locked row numbers them
one after another."""

import pytest
from django.db.models import F
from live.operations import atomic

from apps.redsys.models import OrderCounter, Payment
from base.tenancy.tests.concurrency import at_once, in_a_thread, waits_for_this_session

from .conftest import HUB_DB_COMMITTED, open_check, run, settings_saved, visitor

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("factory_data", "plan_with_room")]

PHONES = 4


def a_tap():
    """A phone's tap on «Pay» of a check of 2,50 €; calling it returns the payment's id."""
    settings_saved(table_payments=True)
    data = {"order_id": str(open_check(250).id), "version": 1, "return_path": "/p/a/order/K7P2XQ"}
    return lambda: run("redsys.payment.start", data, visitor()).id


def test_phones_paying_the_same_check_at_once_get_an_attempt_and_a_number_each():
    tap = a_tap()
    # The business has numbered before: the phones meet at the counter's row, not at making it.
    first = tap()
    started = at_once(*[tap] * PHONES)
    assert sorted([first, *started]) == sorted(Payment.objects.values_list("id", flat=True))
    numbers = sorted(number[4:] for number in Payment.objects.values_list("order_number", flat=True))
    assert numbers == [f"{position:08d}" for position in range(1, PHONES + 2)]
    assert OrderCounter.objects.get().last == PHONES + 1


def test_a_phone_that_meets_another_taking_a_number_waits_for_it_and_takes_the_next_one():
    tap = a_tap()
    tap()
    outcome: list = [None]
    phone = in_a_thread(tap, outcome)
    with atomic():
        # Another attempt takes number 2 and has not ended yet.
        OrderCounter.objects.update(last=F("last") + 1)
        held = waits_for_this_session(phone)
    phone.join(30)
    assert held
    assert not isinstance(outcome[0], Exception), outcome[0]
    assert Payment.objects.get(pk=outcome[0]).order_number[4:] == "00000003"
    assert OrderCounter.objects.get().last == 3
