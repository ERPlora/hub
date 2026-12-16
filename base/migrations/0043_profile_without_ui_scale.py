from django.db import migrations


class Migration(migrations.Migration):
    """The interface size is the device's, not the person's: the browser keeps it, so it leaves the profile.

    The column stays in the database with its default of 100: the code of before still reads and writes it while the
    deploy migrates, and the rows written from now on, which no longer name it, get 100.
    """

    dependencies = [
        ('base', '0042_custom_data'),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.RemoveField(
                    model_name='profile',
                    name='ui_scale',
                ),
            ],
            database_operations=[],
        ),
    ]
