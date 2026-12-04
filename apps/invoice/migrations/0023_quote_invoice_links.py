# Apart from 0022: undone, the statuses fit the narrower column again, in a transaction of their own, before 0022
# narrows it.

from django.db import migrations
from django.db.models import F


def link_invoices_and_count_items(apps, schema_editor):
    quotes = apps.get_model("invoice", "Quote")
    links = quotes.invoices.through
    linked = quotes.objects.using(schema_editor.connection.alias).exclude(invoice=None)
    made = [links(quote_id=quote, invoice_id=invoice) for quote, invoice in linked.values_list("id", "invoice_id")]
    links.objects.using(schema_editor.connection.alias).bulk_create(made)
    rows = apps.get_model("invoice", "QuoteLine").objects.using(schema_editor.connection.alias)
    rows.filter(quote__status="invoiced", kind="item").update(invoiced_quantity=F("quantity"))


def invoice_once_by_the_first(apps, schema_editor):
    # Undone, a quote is invoiced once: one invoiced in parts is invoiced, linked with the first of its invoices.
    quotes = apps.get_model("invoice", "Quote").objects.using(schema_editor.connection.alias)
    quotes.filter(status="partially_invoiced").update(status="invoiced")
    for quote in quotes.filter(invoice=None).exclude(invoices=None).distinct():
        quote.invoice = quote.invoices.order_by("id").first()
        quote.save(update_fields=["invoice"])


class Migration(migrations.Migration):

    dependencies = [
        ('invoice', '0022_quote_invoicing'),
    ]

    operations = [
        migrations.RunPython(link_invoices_and_count_items, invoice_once_by_the_first),
        # The code of before still writes the column during the deploy: it leaves the model only.
        migrations.SeparateDatabaseAndState(
            state_operations=[migrations.RemoveField(model_name='quote', name='invoice')],
            database_operations=[],
        ),
    ]
