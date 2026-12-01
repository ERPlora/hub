from django.db import migrations, models


class Migration(migrations.Migration):
    """A service keeps one margin, the one after each appointment, so the margin before it leaves the model.

    The column stays in the database with a default of its own: the code of before still reads and writes it while
    the deploy migrates, and the rows written from now on, which no longer name it, get 0.
    """

    dependencies = [
        ('service', '0008_actor_without_address'),
    ]

    operations = [
        migrations.AlterField(
            model_name='service',
            name='buffer_before',
            field=models.PositiveIntegerField(db_default=0, default=0, verbose_name='buffer before (min)'),
        ),
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.RemoveField(
                    model_name='service',
                    name='buffer_before',
                ),
            ],
            database_operations=[],
        ),
    ]
