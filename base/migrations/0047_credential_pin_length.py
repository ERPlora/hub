# Each PIN keeps how many digits it has. One chosen before had the business's length, the only one the Hub took, so it
# takes the business's length of now; without settings, the factory's 4 of the column.

from django.db import migrations, models


def a_pin_chosen_before_has_the_business_s_length(apps, schema_editor):
    settings = apps.get_model("base", "AccessSettings").objects.using(schema_editor.connection.alias).first()
    if settings is None or settings.pin_length not in (4, 6):
        return
    credentials = apps.get_model("base", "Credential").objects.using(schema_editor.connection.alias)
    credentials.exclude(pin_hash="").update(pin_length=settings.pin_length)


class Migration(migrations.Migration):

    dependencies = [
        ("base", "0046_failed_event_reason_data"),
    ]

    operations = [
        migrations.AddField(
            model_name="credential",
            name="pin_length",
            field=models.PositiveSmallIntegerField(db_default=4, default=4, verbose_name="PIN digits"),
        ),
        migrations.RunPython(
            a_pin_chosen_before_has_the_business_s_length, migrations.RunPython.noop, hints={"model_name": "credential"}
        ),
    ]
