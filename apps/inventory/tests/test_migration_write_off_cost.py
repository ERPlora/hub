"""Migration 0013 of the inventory app: the write-offs and counts kept without a cost get what their product cost at that
moment, where the business's own record says it, and stay without one where it does not (INVENTORY-F16)."""

from importlib import import_module

import pytest
from django.apps import apps as global_apps
from django.db import connections

from apps.inventory.models import Product, StockMovement
from apps.inventory.tests.test_services import count, create, general, receive, update, write_off
from base.tenancy.context import current_alias

from .conftest import HUB_DB

#: The general tax category every product of these tests takes, created before each test.
__all__ = ["general"]

pytestmark = HUB_DB

MIGRATION = import_module("apps.inventory.migrations.0013_write_off_cost")


class _SchemaEditor:
    @property
    def connection(self):
        return connections[current_alias()]


@pytest.fixture
def migrated():
    """The costs the migration gives the write-offs and counts, in their order, starting as they were kept before it."""

    def run() -> list[int | None]:
        lost = StockMovement.objects.filter(movement_type__in=["write_off", "count"])
        lost.update(unit_cost=None)
        MIGRATION.note_costs(global_apps, _SchemaEditor())
        return list(lost.order_by("created_at", "id").values_list("unit_cost", flat=True))

    return run


def test_a_cost_that_never_changed_is_the_one_it_had(migrated):
    loin = create("Loin", cost=1000, initial_stock="10")
    write_off(loin.id, "3")
    count(loin.id, "5")
    assert migrated() == [1000, 1000]


def test_a_cost_changed_or_received_since_is_the_one_of_its_moment(migrated):
    loin = create("Loin", cost=1000, initial_stock="10")
    update(loin.id, cost=1100)
    write_off(loin.id, "1")
    receive((loin.id, "5", {"unit_cost": 1200}))
    write_off(loin.id, "1")
    update(loin.id, cost=1300)
    assert migrated() == [1100, 1200]


def test_what_the_record_does_not_say_stays_without_a_cost(migrated):
    changed = create("Loin", cost=1000, initial_stock="10")
    write_off(changed.id, "1")  # what it cost until the change is written nowhere
    update(changed.id, cost=1100)
    without = create("Tea", initial_stock="10")
    write_off(without.id, "1")
    unrecorded = create("Ham", cost=500, initial_stock="10")
    update(unrecorded.id, cost=600)
    write_off(unrecorded.id, "1")
    Product.objects.filter(pk=unrecorded.id).update(cost=900)  # the staff's admin leaves no record
    assert migrated() == [None, None, None]


def test_it_leaves_the_other_movements_and_the_products_as_they_are(migrated):
    loin = create("Loin", cost=1000, initial_stock="10")
    write_off(loin.id, "3")
    StockMovement.objects.filter(movement_type="initial").update(unit_cost=None)
    before = Product.objects.values().get()
    migrated()
    assert StockMovement.objects.get(movement_type="initial").unit_cost is None
    assert Product.objects.values().get() == before
