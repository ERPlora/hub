"""The business's logo (BASE-F134): one per business, uploaded in Settings › Business by whoever runs it, and used by
whoever needs it (the booking page, the receipt printer).

It is kept as every image a business shows to anyone (``base.public_images``) in base's public folder, served from the
business's own address, and made once into the dots a receipt printer prints (``base.logo_raster``): the packed rows in
the business's row, so printing opens no image, and a 1-bit PNG next to the original for the screen. ``base.business.get``
gives both addresses and follows ``base.business.logo_changed``. One business's logo is never another's.
"""

import base64
import hashlib
import io
import json

import pytest
from live.context import OperationContext
from live.live_registry import live_registry
from live.models import OutboxEvent
from live.operations import get as operation_named
from PIL import Image as PILImage

from base.logo_raster import raster
from base.media import LOGO_FOLDER
from base.models import Hub, Membership
from base.models.business_logo import BusinessLogo
from base.queries.business_logo import logo_file, logo_url, print_logo
from base.storage import hub_prefix, media_url
from base.tenancy.context import use_hub
from base.tenancy.tests.business import HOST, HUB_DB, A, B, in_business_a
from base.tests.routes import assert_bound
from base.tests.test_images import hub_files as hub_files

__all__ = ["in_business_a"]

pytestmark = HUB_DB

LOGO_CHANGED = "base.business.logo_changed"


def png(size=(60, 20), colour=(0, 0, 0)) -> bytes:
    buffer = io.BytesIO()
    PILImage.new("RGB", size, colour).save(buffer, "PNG")
    return buffer.getvalue()


def name_of(raw: bytes) -> str:
    return f"{hashlib.sha256(raw).hexdigest()[:16]}.png"


def upload(client, raw: bytes, host=HOST, content_type="image/png"):
    body = {"filename": "logo.png", "content_type": content_type, "data_base64": base64.b64encode(raw).decode()}
    return client.post("/api/business/logo", json.dumps(body), content_type="application/json", HTTP_HOST=host)


def remove(client, host=HOST):
    return client.post("/api/business/logo/remove", "{}", content_type="application/json", HTTP_HOST=host)


def business(client, host=HOST) -> dict:
    response = client.get("/api/business", HTTP_HOST=host)
    assert response.status_code == 200, response.content
    return response.json()


def changes() -> list[dict]:
    return [event.payload for event in OutboxEvent.objects.filter(name=LOGO_CHANGED).order_by("id")]


def hub_of(scope) -> Hub:
    return Hub.objects.get(slug=scope.key)


@pytest.fixture
def owner(make_user, client, hub_files):
    client.force_login(make_user("saas:1", host=A.key, role=Membership.Role.OWNER))
    return client


def test_the_routes_are_bound():
    assert_bound("POST", "/business/logo", "base.business.logo_set")
    assert_bound("POST", "/business/logo/remove", "base.business.logo_remove")


def test_without_a_logo_the_business_has_none_to_show_nor_to_print(owner):
    shown = business(owner)
    assert (shown["logo_url"], shown["logo_print_url"]) == ("", "")
    assert print_logo() is None


def test_the_owner_uploads_the_logo_and_it_is_kept_in_base_s_public_folder_with_its_print_version(owner, hub_files):
    raw = png()
    name = name_of(raw)
    stem = name.removesuffix(".png")
    hub = hub_of(A)

    answer = upload(owner, raw)

    assert answer.status_code == 200, answer.content
    url, print_url = media_url(hub.id, f"{LOGO_FOLDER}{name}"), media_url(hub.id, f"{LOGO_FOLDER}{stem}.print.png")
    assert answer.json() == {"id": name, "url": url, "print_url": print_url}
    assert hub_files.open(f"{hub_prefix(hub.id)}/{LOGO_FOLDER}{name}").read() == raw
    assert hub_files.open(f"{hub_prefix(hub.id)}/{LOGO_FOLDER}{stem}.print.png").read() == raster(raw).png
    shown = business(owner)
    assert (shown["logo_url"], shown["logo_print_url"]) == (url, print_url)
    assert logo_url(A) == url


def test_the_print_version_is_kept_in_the_business_s_row_so_printing_opens_no_image(owner):
    raw = png(size=(800, 100))
    upload(owner, raw)
    made = raster(raw)

    assert print_logo() == {"width": made.width, "height": made.height, "data": base64.b64encode(made.rows).decode()}
    row = BusinessLogo.objects.get()
    assert (row.name, row.print_width, row.print_height, bytes(row.print_rows)) == (
        name_of(raw),
        384,
        48,
        made.rows,
    )


def test_each_change_is_in_the_outbox_and_settings_business_follows_it(owner):
    raw = png()
    upload(owner, raw)
    remove(owner)

    assert changes() == [{"logo": name_of(raw)}, {"logo": ""}]
    assert "base.business.get" in live_registry.affected([LOGO_CHANGED])


def test_a_new_logo_takes_the_place_of_the_one_before(owner):
    upload(owner, png(colour=(0, 0, 0)))
    second = png(size=(16, 8), colour=(255, 255, 255))

    upload(owner, second)

    assert BusinessLogo.objects.count() == 1
    assert business(owner)["logo_url"].endswith(name_of(second))
    assert print_logo()["width"] == 16


def test_removing_it_leaves_the_business_without_a_logo_and_its_files_in_place(owner, hub_files):
    raw = png()
    upload(owner, raw)

    answer = remove(owner)

    assert answer.status_code == 200, answer.content
    assert answer.json() == {"id": "", "url": "", "print_url": ""}
    assert (business(owner)["logo_url"], print_logo()) == ("", None)
    # Named by their content, the files stay: a page cached with the old address still finds them.
    assert hub_files.exists(f"{hub_prefix(hub_of(A).id)}/{LOGO_FOLDER}{name_of(raw)}")


def test_removing_no_logo_changes_nothing(owner):
    assert remove(owner).status_code == 200
    assert changes() == []


def test_a_file_that_is_no_image_is_refused_on_its_field_and_the_logo_stays(owner):
    raw = png()
    upload(owner, raw)

    answer = upload(owner, b"text, not a picture")

    assert answer.status_code == 422, answer.content
    assert "data_base64" in answer.json()["error"]["fields"]
    assert business(owner)["logo_url"].endswith(name_of(raw))


@pytest.mark.parametrize("role", [Membership.Role.MANAGER, Membership.Role.EMPLOYEE])
def test_only_who_runs_the_business_changes_its_logo(make_user, client, hub_files, role):
    client.force_login(make_user("saas:2", host=A.key, role=role))

    assert (upload(client, png()).status_code, remove(client).status_code) == (403, 403)
    assert not hub_files.exists(f"{hub_prefix(hub_of(A).id)}/{LOGO_FOLDER}")
    # Everyone of the business sees it.
    assert business(client)["logo_url"] == ""


def test_the_logo_is_served_to_anyone_from_the_business_s_own_address(owner, client):
    upload(owner, png())
    shown = business(owner)
    owner.logout()

    for url in (shown["logo_url"], shown["logo_print_url"]):
        served = client.get(url, HTTP_HOST=f"{HOST}:8000")
        assert served.status_code == 200, url
        assert served["Content-Type"] == "image/png"


def test_whoever_prints_it_finds_its_file_among_the_business_s(owner):
    assert logo_file() == ""

    upload(owner, png())

    assert logo_file() == f"{LOGO_FOLDER}{name_of(png())}"
    remove(owner)
    assert logo_file() == ""


def test_one_business_s_logo_is_never_another_s(owner, hub_b):
    upload(owner, png())

    with use_hub(hub_b):
        ctx = OperationContext(scope=B, actor="bo", permissions=frozenset({"base.view_home"}), language="en")
        on_b = operation_named("base.business.get")(ctx, operation_named("base.business.get").input())
        assert (on_b.logo_url, on_b.logo_print_url, print_logo(), logo_url(B), logo_file()) == ("", "", None, "", "")
