"""Gives the write-offs and the counts kept without a cost what their product cost at that moment.

Every change of a product's cost is written with its moment: in the event of the change or in the reception that brought
it. Where they do not say it, the movement stays without a cost.
"""

from collections import defaultdict

from django.db import migrations

BATCH = 1000


def note_costs(apps, schema_editor):
    movements = apps.get_model("inventory", "StockMovement").objects.using(schema_editor.connection.alias)
    pending = list(
        movements.filter(movement_type__in=["write_off", "count"], unit_cost=None).only("product_id", "created_at")
    )
    if not pending:
        return
    products = {movement.product_id for movement in pending}
    said = _costs_said(apps, schema_editor, movements, products)
    catalog = apps.get_model("inventory", "Product").objects.using(schema_editor.connection.alias)
    current = dict(catalog.filter(pk__in=products).values_list("pk", "cost"))
    for movement in pending:
        movement.unit_cost = _cost_at(movement.created_at, said[movement.product_id], current[movement.product_id])
    movements.bulk_update([movement for movement in pending if movement.unit_cost], ["unit_cost"], batch_size=BATCH)


def _costs_said(apps, schema_editor, movements, products):
    """By product, each moment its cost was written down with that cost, the oldest first."""
    said = defaultdict(list)
    received = movements.filter(movement_type="reception", product_id__in=products).exclude(unit_cost=None)
    for product, moment, cost in received.values_list("product_id", "created_at", "unit_cost"):
        said[product].append((moment, cost))
    by_id = {str(product): product for product in products}
    events = apps.get_model("live", "OutboxEvent").objects.using(schema_editor.connection.alias)
    changes = events.filter(name__in=["inventory.product.updated", "inventory.product.restored"])
    for product, moment, cost in changes.values_list("payload__id", "created_at", "payload__cost").iterator():
        if product in by_id:
            said[by_id[product]].append((moment, cost))
    for costs in said.values():
        costs.sort()
    return said


def _cost_at(moment, said, current):
    """The last cost written before ``moment``, or the product's own when none was ever written. Not known: one from
    before the first written, and any of a product whose cost is not the last written (it changed without a record)."""
    if not said:
        return current or None
    if said[-1][1] != current:
        return None
    before = [cost for at, cost in said if at <= moment]
    return before[-1] or None if before else None


class Migration(migrations.Migration):
    dependencies = [("inventory", "0012_attempt_key"), ("live", "0003_custom_data")]

    operations = [migrations.RunPython(note_costs, migrations.RunPython.noop)]
