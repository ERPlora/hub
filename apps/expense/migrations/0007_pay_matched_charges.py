"""A charge matched with an expense before matching marked expenses as paid pays its expense now, and remembers it did,
so that letting go of it takes the payment back. An expense already paid is left as it is. Backwards nothing changes:
the payments stay."""

from django.db import migrations


def forwards(apps, schema_editor):
    charge_model = apps.get_model("expense", "BankCharge")
    expense_model = apps.get_model("expense", "Expense")
    charges = charge_model.objects.using(schema_editor.connection.alias)
    expenses = expense_model.objects.using(schema_editor.connection.alias)
    unpaid = charges.filter(expense__isnull=False, expense__paid=False, marked_paid=False)
    expense_ids = list(unpaid.values_list("expense_id", flat=True))
    expenses.filter(pk__in=expense_ids, paid=False).update(paid=True)
    charges.filter(expense_id__in=expense_ids).update(marked_paid=True)


class Migration(migrations.Migration):
    dependencies = [
        ("expense", "0006_bank_charge_details"),
    ]

    operations = [
        migrations.RunPython(forwards, migrations.RunPython.noop),
    ]
