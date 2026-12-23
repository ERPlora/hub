"""Tells the delivered orders of Sales orders from the sales of the till, also those delivered before this column.

Sales orders numbers an order ``P-<year>-<sequence>`` and Sales a sale ``<day>-<sequence>``, all digits.
"""

from django.db import migrations, models


def mark_orders(apps, schema_editor):
    SaleStock = apps.get_model("inventory", "SaleStock")
    SaleStock.objects.using(schema_editor.connection.alias).filter(sale_number__startswith="P-").update(is_order=True)


class Migration(migrations.Migration):
    dependencies = [("inventory", "0009_box_weight")]

    operations = [
        migrations.AddField(
            model_name="salestock",
            name="is_order",
            field=models.BooleanField(db_default=False, default=False, verbose_name="sales order"),
        ),
        migrations.RunPython(mark_orders, migrations.RunPython.noop),
    ]
