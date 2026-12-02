# A scheduled task that runs on demand keeps no next run while its app has nothing for it to do, so the worker never
# enters the business for it. Expand only: the column takes NULL; the code of before writes a time on every row, and
# neither runs nor counts one without it. Going back gives every task without a time the current one, so each runs
# once and keeps to its cron again, before the column takes NULL no more.

from django.db import migrations, models
from django.db.models.functions import Now


def give_every_task_a_time(apps, schema_editor):
    rows = apps.get_model("base", "TaskSchedule").objects.using(schema_editor.connection.alias)
    rows.filter(next_run__isnull=True).update(next_run=Now())


class Migration(migrations.Migration):

    dependencies = [
        ("base", "0040_erploras_own_hub_turns_off_apps_out_of_the_store"),
    ]

    operations = [
        migrations.AlterField(
            model_name="taskschedule",
            name="next_run",
            field=models.DateTimeField(null=True, verbose_name="next run"),
        ),
        migrations.RunPython(
            migrations.RunPython.noop, give_every_task_a_time, hints={"model_name": "taskschedule"}
        ),
    ]
