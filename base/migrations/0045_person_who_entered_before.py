# Whoever had entered the business before they left it gets their access back once erplora.com lists them again. From now
# on it is noted when they leave; of those who left earlier, only a PIN tells it, as each person chooses their own once
# inside (a badge may be given to somebody who has not entered yet).

from django.db import migrations, models


def whoever_chose_a_pin_had_entered(apps, schema_editor):
    credentials = apps.get_model("base", "Credential").objects.using(schema_editor.connection.alias)
    people = apps.get_model("base", "HubUser").objects.using(schema_editor.connection.alias)
    with_pin = credentials.exclude(pin_hash="").values("username")
    people.filter(username__in=with_pin).update(entered_before=True)


class Migration(migrations.Migration):

    dependencies = [
        ("base", "0044_profile_preferences_named_as_my_profile"),
    ]

    operations = [
        migrations.AddField(
            model_name="hubuser",
            name="entered_before",
            field=models.BooleanField(db_default=False, default=False, verbose_name="entered before leaving"),
        ),
        migrations.RunPython(
            whoever_chose_a_pin_had_entered, migrations.RunPython.noop, hints={"model_name": "hubuser"}
        ),
    ]
