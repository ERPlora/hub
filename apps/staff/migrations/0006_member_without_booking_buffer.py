from django.db import migrations, models


class Migration(migrations.Migration):
    """The margin after an appointment belongs to each service, so a person's own margin leaves the model.

    The column stays in the database with a default of its own: the code of before still reads and writes it while
    the deploy migrates, and the rows written from now on, which no longer name it, get 0.
    """

    dependencies = [
        ('staff', '0005_scheduleday_weekday_choices'),
    ]

    operations = [
        migrations.AlterField(
            model_name='member',
            name='booking_buffer',
            field=models.PositiveSmallIntegerField(db_default=0, default=0, verbose_name='minutes between appointments'),
        ),
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.RemoveField(
                    model_name='member',
                    name='booking_buffer',
                ),
            ],
            database_operations=[],
        ),
    ]
