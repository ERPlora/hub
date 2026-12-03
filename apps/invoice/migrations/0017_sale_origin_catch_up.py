"""The deploy of 0016 migrates first, so the code of before may still have issued documents of a sale after 0016 ran,
without its number, who charged it or the staff record it was attributed to. Whose a document is is read from those
now: they are copied from the sale as 0016 did. Every sale has a number, so a document of a sale without ``origin`` is
one no copy reached; the rest are not written again. Going back leaves them."""

from django.db import migrations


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
            "FROM sale_sale AS sale WHERE sale.id = document.source_sale_id AND document.origin = ''"
        )


class Migration(migrations.Migration):

    dependencies = [
        ("invoice", "0016_sale_origin"),
    ]

    operations = [
        migrations.RunPython(from_their_sales, migrations.RunPython.noop),
    ]
