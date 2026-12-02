"""Two devices making quotes at once (INVOICE-F28, INVOICE-F32): real sessions in threads, real row locks. Each quote
takes the next number of its year once, without a hole, also when the year's counter is born by them."""

import pytest

from apps.invoice.models import QuoteSeries
from apps.invoice.tests.conftest import HUB_DB_COMMITTED
from apps.invoice.tests.quoted import make_quote
from base.tenancy.tests.concurrency import at_once

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("plan_with_room")]


def test_six_quotes_at_once_take_six_numbers_in_a_row(today, factory_data):
    results = at_once(*(make_quote for _ in range(6)))
    assert sorted(result.number for result in results) == [f"PRE-{today.year}-{n:06d}" for n in range(1, 7)]
    assert QuoteSeries.objects.get(year=today.year).current_number == 6
