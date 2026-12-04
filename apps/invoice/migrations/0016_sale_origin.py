"""A document keeps the sale it comes from: its number, who charged it and the staff record it was attributed to. The
documents already issued of a sale (its ticket or full invoice, the one that replaced its ticket and what rectifies
either) take them from that sale; nothing else of a document changes. Going back drops the columns."""

from django.db import migrations, models


def from_their_sales(apps, schema_editor):
    # Plain SQL, not Sales' models: Invoicing does not require Sales, and a business that never turned it on has
    # neither its tables nor documents of a sale.
    connection = schema_editor.connection
    if "sale_sale" not in connection.introspection.table_names():
        return
    with connection.cursor() as cursor:
        cursor.execute(
            "UPDATE invoice_invoice AS document "
            "SET origin = sale.number, sold_by = sale.created_by, staff_id = sale.staff_id "
            "FROM sale_sale AS sale WHERE sale.id = document.source_sale_id"
        )


class Migration(migrations.Migration):

    dependencies = [
        ('invoice', '0015_quote_draft'),
    ]

    operations = [
        migrations.AddField(
            model_name='invoice',
            name='origin',
            field=models.CharField(blank=True, db_default='', default='', max_length=60, verbose_name='origin'),
        ),
        migrations.AddField(
            model_name='invoice',
            name='sold_by',
            field=models.CharField(blank=True, db_default='', default='', max_length=128, verbose_name='sold by'),
        ),
        migrations.AddField(
            model_name='invoice',
            name='staff_id',
            field=models.UUIDField(blank=True, null=True, verbose_name='served by'),
        ),
        migrations.RunPython(from_their_sales, migrations.RunPython.noop),
    ]
