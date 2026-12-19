from django.db import migrations, models


class Migration(migrations.Migration):
    """No screen searches an automation's own search text any more: the list searches the words its rows say, and the
    staff's admin looks in the name, the event and the steps. The text leaves the model.

    The column stays in the database with a default of its own: the code of before still reads and writes it while
    the deploy migrates, and the automations written from now on, which no longer name it, get an empty one.
    """

    dependencies = [
        ('flow', '0010_custom_data'),
    ]

    operations = [
        migrations.AlterField(
            model_name='flow',
            name='search_text',
            field=models.TextField(blank=True, db_default='', default='', verbose_name='search text'),
        ),
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.RemoveField(
                    model_name='flow',
                    name='search_text',
                ),
            ],
            database_operations=[],
        ),
    ]
