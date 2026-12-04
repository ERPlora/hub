"""The folders an app keeps out of the plan's space (``uncounted_media`` in its ``LiveAppConfig``): what it keeps there as
a record nobody uploaded is not counted, and the rest of its folder still is. On S3 (moto's server) and on disk."""

import uuid

import pytest
from django.apps import apps

from base import files
from base.tenancy.tests.s3 import aws_test_credentials, hub_files_bucket, moto_s3
from base.tests.test_files_delete_hub import keep, on_disk, on_s3, store

__all__ = ["aws_test_credentials", "hub_files_bucket", "moto_s3", "on_disk", "on_s3", "store"]

#: Each key holds five bytes (``keep``).
KEPT = (
    "files/contract.pdf",
    "website/img/a.webp",
    "website/records/b.pdf",
    "website/records/2026/c.pdf",
    "website/records-old/d.pdf",
    "avatars/e.webp",
)


@pytest.fixture
def records(monkeypatch):
    """The website keeps ``website/records/`` out of the plan's space."""
    monkeypatch.setattr(apps.get_app_config("website"), "uncounted_media", ["website/records/"], raising=False)


def test_without_any_folder_left_out_the_whole_prefix_counts(store):
    hub = uuid.uuid7()
    keep(store, hub, *KEPT)

    assert files.space.used_bytes(store, hub) == 5 * len(KEPT)


def test_an_apps_uncounted_folder_is_left_out_and_the_rest_of_its_folder_still_counts(store, records):
    hub = uuid.uuid7()
    keep(store, hub, *KEPT)

    assert files.space.used_bytes(store, hub) == 5 * (len(KEPT) - 2)
    assert files.space.refuse_past_the_space(store, hub, 5, limit_bytes=5 * (len(KEPT) - 1)) is None
