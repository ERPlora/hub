# The queue takes the QR card of a table for the receipt printer. Forward nothing changes. Backwards, a QR card job goes:
# the queue of then has no word for it and no app of then prints it.

from django.db import migrations, models


def forwards(apps, schema_editor):
    """Nothing to change: no job was a QR card before."""


def backwards(apps, schema_editor):
    job = apps.get_model("printing", "PrintJob")
    job.objects.using(schema_editor.connection.alias).filter(document_type="qr_card").delete()


class Migration(migrations.Migration):

    dependencies = [
        ('printing', '0012_custom_data'),
    ]

    operations = [
        migrations.RemoveConstraint(
            model_name='printjob',
            name='printing_job_document_type',
        ),
        migrations.AlterField(
            model_name='printjob',
            name='document_type',
            field=models.CharField(blank=True, choices=[('receipt', 'Receipt'), ('kitchen_order', 'Kitchen order'), ('invoice', 'Invoice'), ('delivery_note', 'Delivery note'), ('barcode_label', 'Barcode label'), ('cash_session_report', 'Cash session report'), ('prebill', 'Pre-bill'), ('qr_card', 'QR card'), ('generic', 'Document')], max_length=32, verbose_name='document type'),
        ),
        migrations.AddConstraint(
            model_name='printjob',
            constraint=models.CheckConstraint(condition=models.Q(models.Q(('kind', 'document'), _negated=True), ('document_type__in', ('receipt', 'kitchen_order', 'invoice', 'delivery_note', 'barcode_label', 'cash_session_report', 'prebill', 'qr_card', 'generic')), _connector='OR'), name='printing_job_document_type'),
        ),
        migrations.RunPython(forwards, backwards),
    ]
