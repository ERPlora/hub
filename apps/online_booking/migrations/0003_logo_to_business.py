"""The booking page's logo becomes the business's logo (``base.BusinessLogo``), uploaded in Settings › Business and used
by the page and by the printed receipts: nobody uploads it again.

The file is copied, in the same file store, from the app's folder to the business's logo folder, and its print version
is made once, as an upload makes it; the original stays where it was. A business that already has a logo keeps its own.
``logo`` leaves the state only: the code of before still reads it while the deploy runs, so its column stays, with its
empty default in the database, and is dropped in a later deploy.
"""

from django.core.files.base import ContentFile
from django.core.files.storage import storages
from django.db import migrations

from base.logo_raster import raster
from base.media import LOGO_FOLDER
from base.queries.business_logo import print_name
from base.storage import hub_prefix

#: Where the booking page kept its logo, under the business's prefix.
BOOKING_FOLDER = "online_booking/logo/"


def _prefix(apps, schema_editor) -> str | None:
    identity = apps.get_model("base", "HubIdentity").objects.using(schema_editor.connection.alias).first()
    return hub_prefix(identity.hub_id) if identity else None


def _copy(store, source: str, target: str) -> bytes:
    with store.open(source, "rb") as file:
        raw = file.read()
    if not store.exists(target):
        store.save(target, ContentFile(raw))
    return raw


def forwards(apps, schema_editor):
    settings = apps.get_model("online_booking", "Settings").objects.using(schema_editor.connection.alias)
    name = settings.values_list("logo", flat=True).first()
    business_logo = apps.get_model("base", "BusinessLogo").objects.using(schema_editor.connection.alias)
    prefix = _prefix(apps, schema_editor)
    store = storages["hub_files"]
    if not name or prefix is None or business_logo.exclude(name="").exists():
        return
    if not store.exists(f"{prefix}/{BOOKING_FOLDER}{name}"):
        return
    raw = _copy(store, f"{prefix}/{BOOKING_FOLDER}{name}", f"{prefix}/{LOGO_FOLDER}{name}")
    printed = raster(raw)
    preview = f"{prefix}/{LOGO_FOLDER}{print_name(name)}"
    if not store.exists(preview):
        store.save(preview, ContentFile(printed.png))
    business_logo.update_or_create(
        singleton=True,
        defaults={
            "name": name,
            "print_width": printed.width,
            "print_height": printed.height,
            "print_rows": printed.rows,
        },
    )


def backwards(apps, schema_editor):
    logo = apps.get_model("base", "BusinessLogo").objects.using(schema_editor.connection.alias).exclude(name="").first()
    prefix = _prefix(apps, schema_editor)
    if logo is None or prefix is None:
        return
    store = storages["hub_files"]
    source = f"{prefix}/{LOGO_FOLDER}{logo.name}"
    if store.exists(source):
        _copy(store, source, f"{prefix}/{BOOKING_FOLDER}{logo.name}")
    apps.get_model("online_booking", "Settings").objects.using(schema_editor.connection.alias).update(logo=logo.name)


class Migration(migrations.Migration):
    dependencies = [
        ("online_booking", "0002_settings_logo"),
        ("base", "0037_business_logo"),
    ]

    operations = [
        migrations.RunPython(forwards, backwards),
        migrations.SeparateDatabaseAndState(
            state_operations=[migrations.RemoveField(model_name="settings", name="logo")],
        ),
    ]
