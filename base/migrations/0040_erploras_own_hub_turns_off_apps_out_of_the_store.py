# ERPlora's own hub starts with every app of the store on, as its rows now say. Its first change wrote every app on,
# the ones out of the store too: they are not on its Apps screen, so nobody can turn them off there, and Online orders
# kept Tables, Schedules and Inventory on. They go off, as in any business, which never has one on. What they brought
# along stays as it is: its owner turns it off on the Apps screen. Only rows under its name or the one its row had
# before, which no business bears. Going back changes nothing: the code of before reads an app off as off.

from django.conf import settings
from django.db import migrations
from django.db.models.functions import Now

#: The apps out of the store when this ran (``listed = False``).
OUT_OF_THE_STORE = ("demo", "online_order")


def turn_off_the_apps_out_of_the_store(apps, schema_editor):
    rows = apps.get_model("base", "AppActivation").objects.using(schema_editor.connection.alias)
    hosts = (settings.PLATFORM_HUB_SLUG, settings.PLATFORM_HUB_FORMER_SLUG)
    rows.filter(host__in=hosts, app__in=OUT_OF_THE_STORE).update(
        state="off", chosen=False, changed_at=Now(), attempts=0, last_error="", next_attempt_at=None
    )


class Migration(migrations.Migration):

    dependencies = [
        ("base", "0039_erploras_own_hub_starts_with_every_app_on"),
    ]

    operations = [
        migrations.RunPython(
            turn_off_the_apps_out_of_the_store, migrations.RunPython.noop, hints={"model_name": "appactivation"}
        ),
    ]
