# The till offers to book the next appointment once one is charged; on by default, and a business that does not
# want it turns it off in the Appointments' settings.

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("appointment", "0006_recurring_day_of_week_choices"),
    ]

    operations = [
        migrations.AddField(
            model_name="settings",
            name="offer_rebooking",
            field=models.BooleanField(
                db_default=True, default=True, verbose_name="offer to book the next appointment when charging one"
            ),
        ),
    ]
