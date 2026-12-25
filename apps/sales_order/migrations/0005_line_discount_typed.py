"""A line says whether its discount was typed, so a typed 0 reads apart from a line that had no rule. Until now a typed
discount was a line with a discount and no rule's name, as only a rule names itself: those are marked typed. A typed 0
saved before cannot be told apart and stays as it reads. Going back drops the column."""

from django.db import migrations, models


def mark_typed(apps, schema_editor):
    line = apps.get_model("sales_order", "SalesOrderLine")
    line.objects.using(schema_editor.connection.alias).filter(rule="", discount__gt=0).update(discount_typed=True)


class Migration(migrations.Migration):

    dependencies = [
        ("sales_order", "0004_line_price_quantity"),
    ]

    operations = [
        migrations.AddField(
            model_name="salesorderline",
            name="discount_typed",
            field=models.BooleanField(db_default=False, default=False, verbose_name="typed discount"),
        ),
        migrations.RunPython(mark_typed, migrations.RunPython.noop),
    ]
