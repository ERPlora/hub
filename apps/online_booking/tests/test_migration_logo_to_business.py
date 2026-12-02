"""Migration 0003 of the booking app: the logo a business had uploaded for its booking page becomes the business's logo
(BASE-F134), with no one uploading it again.

Its file is copied, in the same file store, from the app's folder to the business's logo folder, the original left where
it was (the code of before still serves it while a deploy runs), and its print version is made once, as an upload makes
it. A business that already has a logo keeps its own; one without a booking logo, or whose file is not there, gets
none. Backwards, the booking page takes the business's logo back as its own.

The functions of the ``RunPython`` are called the way the migration runs them, with the models of the state before it
and a schema editor whose connection is business A's own database, inside the test's transaction.
"""

import base64
import io
from importlib import import_module

import pytest
from django.core.files.base import ContentFile
from django.db import connections
from django.db.migrations.loader import MigrationLoader
from PIL import Image as PILImage

from base.logo_raster import raster
from base.media import LOGO_FOLDER
from base.models.business_logo import BusinessLogo
from base.queries.business_logo import print_logo
from base.storage import hub_prefix
from base.tenancy.context import current_alias
from base.tests.test_images import hub_files as hub_files
from control.models.hubs import Hub

from .conftest import HUB_DB, A

pytestmark = HUB_DB

MIGRATION = import_module("apps.online_booking.migrations.0003_logo_to_business")
NAME = "0123456789abcdef.png"
BOOKING_FOLDER = "online_booking/logo/"


class _SchemaEditor:
    @property
    def connection(self):
        return connections[current_alias()]


@pytest.fixture
def before():
    """The models as they are before the migration: the booking settings still have their logo."""
    loader = MigrationLoader(connections[current_alias()], ignore_no_migrations=True)
    return loader.project_state(("online_booking", "0003_logo_to_business"), at_end=False).apps


def png() -> bytes:
    buffer = io.BytesIO()
    PILImage.new("RGB", (60, 20), (0, 0, 0)).save(buffer, "PNG")
    return buffer.getvalue()


def prefix() -> str:
    return hub_prefix(Hub.objects.get(slug=A.key).id)


def booking_logo(before, hub_files, name: str = NAME, raw: bytes | None = None) -> bytes:
    raw = raw or png()
    hub_files.save(f"{prefix()}/{BOOKING_FOLDER}{name}", ContentFile(raw))
    before.get_model("online_booking", "Settings").objects.using(current_alias()).create(logo=name)
    return raw


def test_the_booking_logo_becomes_the_business_s_with_its_print_version(before, hub_files):
    raw = booking_logo(before, hub_files)

    MIGRATION.forwards(before, _SchemaEditor())

    made = raster(raw)
    assert BusinessLogo.objects.get().name == NAME
    assert print_logo() == {"width": made.width, "height": made.height, "data": base64.b64encode(made.rows).decode()}
    assert hub_files.open(f"{prefix()}/{LOGO_FOLDER}{NAME}").read() == raw
    assert hub_files.open(f"{prefix()}/{LOGO_FOLDER}0123456789abcdef.print.png").read() == made.png
    # The code of before still serves it from the app's folder while the deploy runs.
    assert hub_files.open(f"{prefix()}/{BOOKING_FOLDER}{NAME}").read() == raw


def test_a_business_that_already_has_a_logo_keeps_its_own(before, hub_files):
    booking_logo(before, hub_files)
    BusinessLogo.objects.create(name="fedcba9876543210.webp", print_width=8, print_height=1, print_rows=b"\x01")

    MIGRATION.forwards(before, _SchemaEditor())

    assert list(BusinessLogo.objects.values_list("name", "print_width")) == [("fedcba9876543210.webp", 8)]


def test_without_a_booking_logo_the_business_gets_none(before, hub_files):
    before.get_model("online_booking", "Settings").objects.using(current_alias()).create(logo="")

    MIGRATION.forwards(before, _SchemaEditor())

    assert not BusinessLogo.objects.exists()


def test_a_booking_logo_whose_file_is_gone_gives_the_business_none(before, hub_files):
    before.get_model("online_booking", "Settings").objects.using(current_alias()).create(logo=NAME)

    MIGRATION.forwards(before, _SchemaEditor())

    assert not BusinessLogo.objects.exists()


def test_backwards_the_booking_page_takes_the_business_s_logo_as_its_own(before, hub_files):
    raw = booking_logo(before, hub_files)
    MIGRATION.forwards(before, _SchemaEditor())
    hub_files.delete(f"{prefix()}/{BOOKING_FOLDER}{NAME}")
    settings = before.get_model("online_booking", "Settings").objects.using(current_alias())
    settings.update(logo="")

    MIGRATION.backwards(before, _SchemaEditor())

    assert settings.get().logo == NAME
    assert hub_files.open(f"{prefix()}/{BOOKING_FOLDER}{NAME}").read() == raw
