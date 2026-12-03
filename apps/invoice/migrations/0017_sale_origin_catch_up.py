"""The deploy of 0016 migrates first, so the code of before may still have issued documents of a sale after 0016 ran,
without its number, who charged it or the staff record it was attributed to. Whose a document is is read from those
now: they are copied from the sale as 0016 did. Every sale has a number, so a document of a sale without ``origin`` is
one no copy reached; the rest are not written again. Going back leaves them."""

from django.db import migrations
from django.db.models import OuterRef, Subquery


def from_their_sales(apps, schema_editor):
    sales = apps.get_model("sale", "Sale").objects.using(schema_editor.connection.alias)
    invoices = apps.get_model("invoice", "Invoice").objects.using(schema_editor.connection.alias)
    sale = sales.filter(pk=OuterRef("source_sale_id"))
    invoices.filter(source_sale__isnull=False, origin="").update(
        origin=Subquery(sale.values("number")[:1]),
        sold_by=Subquery(sale.values("created_by")[:1]),
        staff_id=Subquery(sale.values("staff_id")[:1]),
    )


class Migration(migrations.Migration):

    dependencies = [
        ("invoice", "0016_sale_origin"),
    ]

    operations = [
        migrations.RunPython(from_their_sales, migrations.RunPython.noop),
    ]
