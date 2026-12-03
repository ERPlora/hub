"""Real sessions in threads, real row locks: a change of a delivery zone holds the zone's row, so two people changing
it at once both keep what they changed."""

import pytest

from apps.customer.tests.conftest import writes
from apps.online_order.models import DeliveryZone
from base.tenancy.tests.concurrency import meanwhile, plan_with_room

from .conftest import HUB_DB_COMMITTED, ctx_for, make_delivery_zone, run

__all__ = ["plan_with_room"]

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("plan_with_room", "spa_manifest")]


def test_a_delivery_zone_changed_by_two_people_at_once_keeps_both_changes():
    centre = make_delivery_zone("Centre", "28001")

    def change(**what):
        return lambda: run("online_order.delivery_zone.update", {"id": str(centre.id), **what}, ctx_for())

    with meanwhile(writes("online_order_deliveryzone"), change(min_order=1500)) as other:
        change(delivery_fee=300)()
    assert getattr(other[0], "min_order", other[0]) == 1500
    centre = DeliveryZone.objects.get()
    assert (centre.min_order, centre.delivery_fee) == (1500, 300)
