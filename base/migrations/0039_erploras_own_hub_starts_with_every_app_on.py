# ERPlora's own hub now chooses its apps as any business, starting with every app on. Until now nobody read its rows
# (every app was on in it whatever they said). Its first change wrote every app off, VeriFactu with the rest, and
# changed nothing: those rows say nothing its owner chose and are dropped, so it starts with every app on. Rows with
# VeriFactu on started from every app on, and VeriFactu never goes off there, so they say what its owner turned off:
# they stay. The same under its name and under the one its row had before; no business bears either name, so no other
# business's rows are touched. Going back changes nothing: the code of before never read them.

from django.conf import settings
from django.db import migrations

WANTED = ("on", "creating", "failed")


def drop_the_rows_its_owner_never_chose(apps, schema_editor):
    rows = apps.get_model("base", "AppActivation").objects.using(schema_editor.connection.alias)
    for host in (settings.PLATFORM_HUB_SLUG, settings.PLATFORM_HUB_FORMER_SLUG):
        if not rows.filter(host=host, app="verifactu", state__in=WANTED).exists():
            rows.filter(host=host).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("base", "0038_support_unread"),
    ]

    operations = [
        migrations.RunPython(
            drop_the_rows_its_owner_never_chose, migrations.RunPython.noop, hints={"model_name": "appactivation"}
        ),
    ]
