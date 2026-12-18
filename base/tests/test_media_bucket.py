"""``/p/media/`` and ``/p/catalog/`` with the hub file store in a bucket, as in AWS (base.media, base.image_catalog).

The Hub decides who may see a public photo (the host's own business, a folder an app declares public, an app that is
on, an image the library names) and sends the browser to the bucket for its bytes: a redirect to a link signed for
ten minutes, which the browser keeps for five. The web process never reads the photo, so a page with many photos no
longer holds it while other requests of the same business wait. A members' file is still served by the Hub after its
session is checked, because a signed link works for whoever holds it. A real S3 server (moto's) keeps the files, and
each redirect is followed to it as a browser does.
"""

import json
import threading
import urllib.error
import urllib.request
from urllib.parse import parse_qs, urlsplit

import pytest
from django.core.files.base import ContentFile
from django.core.files.storage import storages

from base import image_catalog
from base.storage import hub_prefix, media_url
from base.tenancy.tests import s3
from base.tenancy.tests.business import HOST, HUB_DB, A, B, in_business_a

__all__ = ["in_business_a"]
pytestmark = HUB_DB

moto_s3 = s3.moto_s3
aws_test_credentials = s3.aws_test_credentials
hub_files_bucket = s3.hub_files_bucket

ON_A = f"{HOST}:8000"
ON_B = f"{B.key}.localhost:8000"
PNG = b"\x89PNG\r\n\x1a\n" + b"pixels" * 100
WEBP = b"RIFF\x00\x00\x00\x00WEBPVP8 " + b"pixels" * 100
YEAR = "public, max-age=31536000, immutable"
KEPT_FIVE_MINUTES = "public, max-age=300"
PHOTO = "website/img/3f2a9c.png"
LIBRARY = [{"name": "entrecot", "folder": "hospitality", "title": {"en": "Entrecote", "es": "Entrecot"}, "tags": {}}]


@pytest.fixture(autouse=True)
def library_read_afresh():
    image_catalog._kept.clear()
    yield
    image_catalog._kept.clear()


@pytest.fixture
def in_the_bucket(hub_files_bucket, settings):
    """The hub file store and the library in the bucket, as in AWS (no ``CATALOG_DIR``)."""
    settings.CATALOG_DIR = ""
    return storages["hub_files"]


@pytest.fixture
def a(in_the_bucket, hub_a):
    in_the_bucket.save(f"{hub_prefix(hub_a.id)}/{PHOTO}", ContentFile(PNG))
    return hub_a


@pytest.fixture
def never_read_here(in_the_bucket, monkeypatch):
    """The Hub opening a photo of the store fails the test; the library's manifest it still reads, as it always did."""
    real = in_the_bucket.open

    def opened(name, mode="rb"):
        if name == f"{image_catalog.PREFIX}{image_catalog.MANIFEST}":
            return real(name, mode)
        raise AssertionError(f"The Hub read {name}, which it had to send the browser to the bucket for.")

    monkeypatch.setattr(in_the_bucket, "open", opened)


@pytest.fixture
def member(client, make_user, a):
    """A session of business A, opened on its host."""
    from base.session_host import SESSION_HOST_KEY

    client.force_login(make_user("saas:7", host=A.key))
    session = client.session
    session[SESSION_HOST_KEY] = A.key
    session.save()
    return client


@pytest.fixture
def library(in_the_bucket, moto_s3, hub_files_bucket):
    """The library as ERPlora/blueprints publishes it, under ``shared/catalog/`` of the bucket."""
    put = s3.client(moto_s3).put_object
    put(Bucket=hub_files_bucket, Key="shared/catalog/catalog.json", Body=json.dumps({"version": 1, "images": LIBRARY}))
    for name in ("entrecot", "stray"):
        put(Bucket=hub_files_bucket, Key=f"shared/catalog/hospitality/{name}.webp", Body=WEBP)


def follow(response) -> tuple:
    """What the bucket answers at the redirect's link, as a browser following it gets it."""
    try:
        with urllib.request.urlopen(response["Location"], timeout=10) as answer:
            return answer.status, answer.headers["Content-Type"], answer.headers["Cache-Control"], answer.read()
    except urllib.error.HTTPError as error:
        return error.code, None, None, b""


def signed(response) -> tuple[str, str, list, list]:
    """Where the redirect's link points (its origin and path) and how it is signed (algorithm and life)."""
    link = urlsplit(response["Location"])
    query = parse_qs(link.query)
    return f"{link.scheme}://{link.netloc}", link.path, query.get("X-Amz-Algorithm"), query.get("X-Amz-Expires")


def test_a_public_photo_is_sent_to_the_bucket_and_never_read_by_the_hub(
    client, a, never_read_here, moto_s3, hub_files_bucket
):
    response = client.get(media_url(a.id, PHOTO), HTTP_HOST=ON_A)
    assert response.status_code == 302
    where = (moto_s3, f"/{hub_files_bucket}/{hub_prefix(a.id)}/{PHOTO}", ["AWS4-HMAC-SHA256"], ["600"])
    assert signed(response) == where
    assert response["Cache-Control"] == KEPT_FIVE_MINUTES
    assert not response.cookies
    assert follow(response) == (200, "image/png", YEAR, PNG)


def test_head_gets_the_same_redirect(client, a, never_read_here):
    response = client.head(media_url(a.id, PHOTO), HTTP_HOST=ON_A)
    assert (response.status_code, response["Cache-Control"]) == (302, KEPT_FIVE_MINUTES)


def test_a_photo_the_bucket_does_not_hold_is_not_found_there(client, a):
    response = client.get(media_url(a.id, "website/img/000000.png"), HTTP_HOST=ON_A)
    # S3 answers 404 to a link signed by whoever may list the bucket (the task role); moto answers 403.
    assert (response.status_code, follow(response)[0] in (403, 404)) == (302, True)


def test_another_business_s_photo_is_never_signed_on_this_host(client, a, in_the_bucket, hub_b, never_read_here):
    b_photo = "website/img/b0b0b0.png"
    in_the_bucket.save(f"{hub_prefix(hub_b.id)}/{b_photo}", ContentFile(PNG))
    assert client.get(media_url(hub_b.id, b_photo), HTTP_HOST=ON_A).status_code == 404
    assert client.get(f"/p/media/{a.id.hex}/../{hub_prefix(hub_b.id)}/{b_photo}", HTTP_HOST=ON_A).status_code == 404
    # On its own host it is sent to the bucket, under its own prefix.
    response = client.get(media_url(hub_b.id, b_photo), HTTP_HOST=ON_B)
    assert signed(response)[1].endswith(f"/{hub_prefix(hub_b.id)}/{b_photo}")
    assert follow(response)[0] == 200


def test_a_folder_no_app_declares_is_never_signed(client, a, in_the_bucket, never_read_here):
    in_the_bucket.save(f"{hub_prefix(a.id)}/files/contract.pdf", ContentFile(b"%PDF"))
    assert client.get(media_url(a.id, "files/contract.pdf"), HTTP_HOST=ON_A).status_code == 404


def test_an_app_turned_off_has_none_of_its_photos_signed(client, a, never_read_here):
    from base import activation
    from base.models.activation import AppActivation

    assert AppActivation.objects.filter(host=A.key, app="website").update(state="off", chosen=False) == 1
    activation.forget(A.key)
    assert client.get(media_url(a.id, PHOTO), HTTP_HOST=ON_A).status_code == 404


def test_a_members_file_is_still_served_by_the_hub_and_only_to_its_session(client, member, a, in_the_bucket):
    in_the_bucket.save(f"{hub_prefix(a.id)}/avatars/0123456789abcdef.png", ContentFile(PNG))
    url = media_url(a.id, "avatars/0123456789abcdef.png")
    response = member.get(url, HTTP_HOST=ON_A)
    assert (response.status_code, response["Cache-Control"]) == (200, "private, max-age=31536000, immutable")
    assert b"".join(response.streaming_content) == PNG
    assert type(client)().get(url, HTTP_HOST=ON_A).status_code == 404


def test_each_request_s_own_thread_signs_with_the_same_s3_client(in_the_bucket, monkeypatch):
    # Django runs each request's view in a thread of its own. The store's connection is kept per thread, so a link
    # signed through it would build a boto3 session per photo: a third of a second of CPU that holds the process.
    from storages.backends.s3 import S3Storage

    from base.media import to_the_bucket

    sessions = []
    real = S3Storage._create_session
    monkeypatch.setattr(S3Storage, "_create_session", lambda store: sessions.append(1) or real(store))
    links = []

    def sign(number: int) -> None:
        links.append(to_the_bucket(in_the_bucket, f"hub-0000/website/img/{number}.png", "image/png")["Location"])

    for number in range(3):
        thread = threading.Thread(target=sign, args=(number,))
        thread.start()
        thread.join()
    assert (len(links), len(sessions)) == (3, 1)


def test_a_library_photo_is_sent_to_the_bucket_and_never_read_by_the_hub(
    client, hub_a, library, never_read_here, moto_s3, hub_files_bucket
):
    response = client.get("/p/catalog/hospitality/entrecot.webp", HTTP_HOST=ON_A)
    assert response.status_code == 302
    where = (moto_s3, f"/{hub_files_bucket}/shared/catalog/hospitality/entrecot.webp", ["AWS4-HMAC-SHA256"], ["600"])
    assert signed(response) == where
    assert response["Cache-Control"] == KEPT_FIVE_MINUTES
    assert follow(response) == (200, "image/webp", YEAR, WEBP)


def test_a_file_the_library_does_not_name_is_never_signed(client, hub_a, library, never_read_here):
    # The bucket holds it, but the manifest does not name it.
    assert client.get("/p/catalog/hospitality/stray.webp", HTTP_HOST=ON_A).status_code == 404
