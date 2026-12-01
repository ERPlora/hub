# A job can be «unknown»: the printer cut off with part of it written, or the device never answered, and nobody knows
# whether the paper came out. Forward nothing changes. Backwards, an unknown job becomes a failed one, stamped when it
# was last handed out: the state the queue knew for a job it gave up on, which a person still retries or cancels.

from django.db import migrations, models
from django.db.models.functions import Coalesce


def forwards(apps, schema_editor):
    """Nothing to change: no job was unknown before."""


def backwards(apps, schema_editor):
    job = apps.get_model("printing", "PrintJob")
    job.objects.using(schema_editor.connection.alias).filter(status="unknown").update(
        status="failed", failed_at=Coalesce("failed_at", "sent_at", "created_at")
    )


class Migration(migrations.Migration):
    dependencies = [("printing", "0008_printer_profile")]

    operations = [
        migrations.AlterField(
            model_name="printjob",
            name="status",
            field=models.CharField(
                choices=[
                    ("pending", "Pending"),
                    ("sent", "Sent"),
                    ("done", "Printed"),
                    ("failed", "Failed"),
                    ("unknown", "Unknown"),
                    ("cancelled", "Cancelled"),
                ],
                default="pending",
                max_length=16,
                verbose_name="status",
            ),
        ),
        migrations.RunPython(forwards, backwards),
    ]
