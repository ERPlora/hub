"""A document keeps its sale and its refund as plain ids, with no foreign key to Sales' tables: Invoicing does not
require Sales. The database of a business whose documents were made while it did still holds those two keys: they go,
read by name from the catalog, and the columns, their rows, their indexes and the one-document-per-sale, per-void and
per-refund unique indexes stay as they are. Going back leaves the database as it is: the models hold no such key."""

from django.db import migrations

SALES_TABLES = ("sale_sale", "sale_refund")


def drop_the_keys_to_sales(apps, schema_editor):
    connection = schema_editor.connection
    with connection.cursor() as cursor:
        constraints = connection.introspection.get_constraints(cursor, "invoice_invoice")
    for name, constraint in sorted(constraints.items()):
        target = constraint.get("foreign_key")
        if target and target[0] in SALES_TABLES:
            schema_editor.execute(f"ALTER TABLE invoice_invoice DROP CONSTRAINT {schema_editor.quote_name(name)}")


class Migration(migrations.Migration):
    dependencies = [
        ("invoice", "0017_sale_origin_catch_up"),
    ]

    operations = [
        migrations.RunPython(drop_the_keys_to_sales, migrations.RunPython.noop),
    ]
