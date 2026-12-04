"""Two charges at once, the first a business ever takes online: one «Online payment» is made and both charge with it."""

import dataclasses

import pytest
from live.models import OutboxEvent

from apps.sale.models.payment_methods import PaymentMethod
from apps.sale.queries.payment_methods import TAKE_ONLINE_PAYMENT
from apps.sale.tests.conftest import ctx_for, run
from base.tenancy.tests.business import HUB_DB_COMMITTED
from base.tenancy.tests.concurrency import at_once

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("factory_data", "plan_with_room")]


def ensure():
    ctx = ctx_for()
    return run(
        "sale.payment_method.ensure_online",
        {},
        dataclasses.replace(ctx, permissions=ctx.permissions | {TAKE_ONLINE_PAYMENT}),
    ).id


@pytest.mark.parametrize("settings_saved", [False, True])
def test_calls_at_once_make_one_method(settings_saved):
    if settings_saved:
        run("sale.settings.update", {"allow_transfer": True})
    found = at_once(*[ensure] * 6)
    (made,) = PaymentMethod.objects.filter(available_in_pos=False)
    assert found == [made.pk] * 6
    assert OutboxEvent.objects.filter(name="sale.payment_method.created").count() == 1
