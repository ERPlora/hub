"""The booking page's logo is the business's (BASE-F134): uploaded once in Settings › Business, it shows at the top of
the page and of the customer's personal link, from the business's own address, the only one the page's Content Security
Policy loads images from. The app keeps no logo of its own: its settings neither take nor give one, and the upload it
had is gone."""

import base64
import hashlib
import io

import pytest
from live.operations import UnknownOperation
from PIL import Image as PILImage

from apps.flow.tests.test_api import post
from base.media import LOGO_FOLDER
from base.storage import media_url
from base.tests.test_images import hub_files as hub_files
from base.tests.test_public_door import B_HOST, door
from control.models.hubs import Hub

from .conftest import HOST, HUB_DB, A, make_page, public, run
from .test_api import admin_client as admin_client

pytestmark = HUB_DB


def png(colour=(200, 30, 30)) -> bytes:
    buffer = io.BytesIO()
    PILImage.new("RGB", (60, 20), colour).save(buffer, "PNG")
    return buffer.getvalue()


def business_logo(raw: bytes) -> str:
    """The business's logo, uploaded as Settings › Business uploads it; its address."""
    data = {"filename": "logo.png", "content_type": "image/png", "data_base64": base64.b64encode(raw).decode()}
    return run("base.business.logo_set", data, role="hub_owner").url


def hub_of(scope):
    return Hub.objects.get(slug=scope.key).id


def test_the_page_shows_the_business_s_logo_from_its_own_address(hub_files):
    make_page()
    raw = png()

    url = business_logo(raw)

    assert url == media_url(hub_of(A), f"{LOGO_FOLDER}{hashlib.sha256(raw).hexdigest()[:16]}.png")
    assert public("page").logo_url == url


def test_without_a_logo_of_the_business_the_page_shows_its_name_alone():
    make_page()
    assert public("page").logo_url == ""


def test_the_settings_neither_give_nor_take_a_logo(admin_client):
    make_page()

    shown = run("online_booking.settings.get").model_dump()
    refused = post(admin_client, "/online_booking/settings", {"logo": "0123456789abcdef.png"})

    assert "logo" not in shown and "logo_url" not in shown
    assert (refused.status_code, set(refused.json()["error"]["fields"])) == (422, {"logo"})


def test_the_app_s_own_upload_is_gone(admin_client):
    body = {"filename": "logo.png", "content_type": "image/png", "data_base64": base64.b64encode(png()).decode()}

    assert post(admin_client, "/online_booking/settings/logo", body).status_code in (404, 405)
    with pytest.raises(UnknownOperation):
        run("online_booking.settings.upload_logo", body)


def test_the_logo_a_visitor_opens_is_the_business_s_and_another_business_does_not_serve_it(client, hub_files):
    raw = png()
    make_page()
    business_logo(raw)

    url = door(client, "online_booking.public.page").json()["logo_url"]
    served = client.get(url, HTTP_HOST=HOST)

    assert served.status_code == 200
    assert b"".join(served.streaming_content) == raw
    assert client.get(url, HTTP_HOST=B_HOST).status_code == 404


def test_a_business_s_logo_never_shows_on_another_s_page(hub_files, hub_b):
    from base.tenancy.context import use_hub

    from .conftest import B

    make_page()
    business_logo(png())
    with use_hub(hub_b):
        make_page()
        assert run("online_booking.public.page", ctx=None, scope=B, permissions={"online_booking.public"}).logo_url == ""
