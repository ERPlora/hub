"""Two devices confirming at once: real sessions in threads, real row locks. Each expense takes the next register number
of its year once, without a hole, also when the year's counter is born by them."""

import pytest
from django.utils import timezone

from base.business import business_zone

from apps.expense.tests.conftest import HUB_DB_COMMITTED, ready_to_confirm, run
from base.tenancy.tests.concurrency import at_once

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("plan_with_room")]


def test_six_confirmations_at_once_take_six_numbers_in_a_row():
    from apps.expense.models import RegistryCounter

    expenses = [ready_to_confirm(number=f"F-{index}") for index in range(6)]
    results = at_once(*(lambda expense=expense: run("expense.expense.confirm", {"id": str(expense.id)}) for expense in expenses))
    year = timezone.localdate(timezone=business_zone()).year
    assert sorted(result.registry_number for result in results) == [1, 2, 3, 4, 5, 6]
    assert RegistryCounter.objects.get(year=year).current_number == 6
