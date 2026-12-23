"""Migration 0010 of the inventory app: the orders delivered before it are told from the sales of the till, so their
movements read by the order's number too (INVENTORY-F39)."""

import uuid
from importlib import import_module

from django.apps import apps as global_apps
from django.db import connections

from apps.inventory.models import SaleStock
from base.tenancy.context import current_alias

from .conftest import HUB_DB

pytestmark = HUB_DB

MIGRATION = import_module("apps.inventory.migrations.0010_sale_stock_is_order")


class _SchemaEditor:
    @property
    def connection(self):
        return connections[current_alias()]


def test_only_the_notes_numbered_as_an_order_become_orders():
    for number in ("P-2026-0001", "P-2026-10000", "20261021-0003", ""):
        SaleStock.objects.create(sale_id=uuid.uuid7(), state="moved", sale_number=number)

    MIGRATION.mark_orders(global_apps, _SchemaEditor())

    marked = SaleStock.objects.filter(is_order=True).values_list("sale_number", flat=True)
    assert set(marked) == {"P-2026-0001", "P-2026-10000"}
