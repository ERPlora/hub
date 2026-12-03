"""A document keeps the sale it comes from: its number, who charged it and the staff record it was attributed to. The
documents already issued of a sale (its ticket or full invoice, the one that replaced its ticket and what rectifies
either) take them from that sale; nothing else of a document changes. Going back drops the columns."""

from django.db import migrations, models
from django.db.models import OuterRef, Subquery


def from_their_sales(apps, schema_editor):
    sales = apps.get_model("sale", "Sale").objects.using(schema_editor.connection.alias)
    invoices = apps.get_model("invoice", "Invoice").objects.using(schema_editor.connection.alias)
    sale = sales.filter(pk=OuterRef("source_sale_id"))
    invoices.filter(source_sale__isnull=False).update(
        origin=Subquery(sale.values("number")[:1]),
        sold_by=Subquery(sale.values("created_by")[:1]),
        staff_id=Subquery(sale.values("staff_id")[:1]),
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
