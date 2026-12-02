"""The booking page no longer keeps a logo of its own: it shows the business's logo (``base.BusinessLogo``), uploaded in
Settings › Business.

``logo`` leaves the state only: the code of before still reads it while the deploy runs, so its column stays, with its
empty default in the database, and is dropped in a later deploy. Nothing is copied from it: a schema migration reads
and writes no file of the business, so a logo uploaded on the booking page is uploaded again in the business's data.
"""

from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("online_booking", "0002_settings_logo"),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            state_operations=[migrations.RemoveField(model_name="settings", name="logo")],
        ),
    ]
