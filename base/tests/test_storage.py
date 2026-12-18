"""``hub_files``: the hub's file store, S3 in AWS and the disk locally.

Terraform hands the Hub's task ``AWS_STORAGE_BUCKET_NAME`` (``erplora-prod-hubs``, ``erplora-pre-hubs``) and
``AWS_REGION`` (``aws/stacks/prod/apps.tf``), and the task role holds Get/Put/Delete on that bucket: no keys. The
bucket stays private (no ACL per object): a public photo is handed out by a link the Hub signs for ten minutes, on the
bucket's own address, the one the pages' CSP lets images come from. Keys are content hashes, so the same key always
holds the same bytes.
"""

import io
import uuid
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from django.core.files.storage import FileSystemStorage
from storages.backends.s3 import S3Storage

from base.storage import LINK_SECONDS, hub_files_origin, hub_files_storage, hub_prefix, media_url
from base.tenancy.tests import s3

aws_test_credentials = s3.aws_test_credentials
MEDIA_ROOT = Path("/srv/hub/media")


def test_with_a_bucket_the_hub_files_go_to_s3_with_the_task_role():
    env = {"AWS_STORAGE_BUCKET_NAME": "erplora-prod-hubs", "AWS_REGION": "eu-central-1"}
    assert hub_files_storage(env, MEDIA_ROOT) == {
        "BACKEND": "storages.backends.s3.S3Storage",
        "OPTIONS": {
            "bucket_name": "erplora-prod-hubs",
            "default_acl": None,
            "file_overwrite": True,
            "querystring_auth": True,
            "querystring_expire": 600,
            "signature_version": "s3v4",
            "addressing_style": "virtual",
            "region_name": "eu-central-1",
        },
    }


def test_the_region_is_ireland_unless_the_environment_says_otherwise():
    storage = hub_files_storage({"AWS_STORAGE_BUCKET_NAME": "erplora-pre-hubs"}, MEDIA_ROOT)
    assert storage["OPTIONS"]["region_name"] == "eu-west-1"


def test_the_s3_options_are_ones_django_storages_knows():
    # S3Storage refuses an option it does not know (ImproperlyConfigured); building it touches no network.
    options = hub_files_storage({"AWS_STORAGE_BUCKET_NAME": "erplora-prod-hubs"}, MEDIA_ROOT)["OPTIONS"]
    storage = S3Storage(**options)
    assert (storage.bucket_name, storage.default_acl, storage.file_overwrite, storage.querystring_auth) == (
        "erplora-prod-hubs",
        None,
        True,
        True,
    )
    # No keys of its own: boto3 takes the task role's credentials.
    assert (storage.access_key, storage.secret_key) == (None, None)


def test_a_file_s_link_is_signed_for_ten_minutes_with_sigv4_on_the_bucket_s_own_address(aws_test_credentials):
    # Buckets made after June 2020 refuse SigV2, which botocore signs a link with unless told otherwise.
    env = {"AWS_STORAGE_BUCKET_NAME": "erplora-prod-hubs", "AWS_REGION": "eu-west-1"}
    storage = S3Storage(**hub_files_storage(env, MEDIA_ROOT)["OPTIONS"])
    link = urlsplit(storage.url("hub-0000/website/img/3f2a9c.png"))
    origin = "https://erplora-prod-hubs.s3.eu-west-1.amazonaws.com"
    assert (f"{link.scheme}://{link.netloc}", link.path) == (origin, "/hub-0000/website/img/3f2a9c.png")
    assert hub_files_origin(env) == origin
    query = parse_qs(link.query)
    assert (query["X-Amz-Algorithm"], query["X-Amz-Expires"]) == (["AWS4-HMAC-SHA256"], [str(LINK_SECONDS)])
    assert LINK_SECONDS == 600


def test_the_bucket_s_address_is_in_ireland_unless_the_environment_says_otherwise():
    origin = hub_files_origin({"AWS_STORAGE_BUCKET_NAME": "erplora-pre-hubs"})
    assert origin == "https://erplora-pre-hubs.s3.eu-west-1.amazonaws.com"


def test_without_a_bucket_no_other_address_serves_the_files():
    assert hub_files_origin({}) == hub_files_origin({"AWS_STORAGE_BUCKET_NAME": ""}) == ""


def test_without_a_bucket_the_hub_files_stay_on_disk_under_media_root():
    expected = {"BACKEND": "django.core.files.storage.FileSystemStorage", "OPTIONS": {"location": MEDIA_ROOT}}
    assert hub_files_storage({}, MEDIA_ROOT) == expected
    # An empty variable is no bucket (an .env line left blank).
    assert hub_files_storage({"AWS_STORAGE_BUCKET_NAME": ""}, MEDIA_ROOT) == expected


def test_the_disk_store_writes_under_media_root(tmp_path):
    options = hub_files_storage({}, tmp_path)["OPTIONS"]
    storage = FileSystemStorage(**options)
    name = storage.save("hub-0000/website/img/abc.png", io.BytesIO(b"png"))
    assert (tmp_path / name).read_bytes() == b"png"


HUB_ID = uuid.UUID("0199c4b0-0000-7000-8000-00000000abcd")


def test_a_hub_s_files_live_under_its_own_prefix():
    # The id's hex, as the hub databases are named (``hub_<hex>``): one prefix per hub, never shared.
    assert hub_prefix(HUB_ID) == "hub-0199c4b000007000800000000000abcd"


def test_a_file_is_served_by_the_hub_at_p_media():
    url = media_url(HUB_ID, "website/img/3f2a9c.png")
    assert url == "/p/media/0199c4b000007000800000000000abcd/website/img/3f2a9c.png"


def test_the_url_of_a_name_with_odd_characters_is_quoted():
    assert media_url(HUB_ID, "docs/a b#1.pdf").endswith("/docs/a%20b%231.pdf")
