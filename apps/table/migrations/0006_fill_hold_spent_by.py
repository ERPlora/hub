# A hold spent before it kept its check takes the one that sat at its table at that very instant: seating writes the
# start of the stretch at the table and the hold's last change with the same time. Backwards, nothing changes: the
# column goes with the migration before.

from django.db import migrations
from django.db.models import OuterRef, Subquery


def forwards(apps, schema_editor):
    alias = schema_editor.connection.alias
    seated = (
        apps.get_model("table", "SessionMove")
        .objects.using(alias)
        .filter(table=OuterRef("table"), assigned_at=OuterRef("updated_at"))
        .values("session")[:1]
    )
    apps.get_model("table", "Hold").objects.using(alias).filter(status="consumed").update(spent_by=Subquery(seated))


class Migration(migrations.Migration):

    dependencies = [
        ('table', '0005_hold_spent_by'),
    ]

    operations = [
        migrations.RunPython(forwards, migrations.RunPython.noop),
    ]
