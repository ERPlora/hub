"""What the jump to erplora.com asks of it from a browser whose device the business removed.

A removed device keeps its cookie and the hub no longer knows it. erplora.com's session may still be open in that
browser, so the jump asks for the credentials (OIDC's ``prompt=login``) until somebody signs in there.
"""

import pytest

from base import access
from base.models.access import TrustedDevice
from base.services.devices import _remove_devices
from base.tenancy.context import use_hub
from base.tests.test_access_account import enter
from base.tests.test_access_entry import a_device, as_a_browser, page, query, till_asks, with_pin
from base.tests.test_auth_views import A, HOST, ON_HUB_A
from base.tests.test_middleware import through_the_jump

pytestmark = ON_HUB_A

SIGN_IN_AGAIN = {"prompt": "login"}


@pytest.fixture
def ana(make_user, saas):
    return make_user("saas:1", host=A, first_name="Ana")


def removed(client, hub, mode=access.SHARED) -> None:
    """This browser's device, removed from «Devices»."""
    with use_hub(hub):
        _remove_devices([a_device(client, mode=mode).pk])


def opened(client) -> dict:
    """What erplora.com is asked when this browser, without a session, opens a page of the business."""
    return till_asks(through_the_jump(client, page(client), HOST))


@pytest.mark.parametrize("mode", [access.SHARED, access.PERSONAL])
def test_a_removed_device_asks_erplora_com_for_the_credentials(client, ana, hub_a, mode):
    removed(client, hub_a, mode)
    assert opened(client) == SIGN_IN_AGAIN


def test_the_open_page_of_a_removed_device_asks_too_once_it_hears_its_session_ended(client, fake_saas, hub_a):
    fake_saas()
    enter(client)
    with use_hub(hub_a):
        _remove_devices(list(TrustedDevice.objects.values_list("pk", flat=True)))
    as_a_browser(client, client.get("/api/live", HTTP_HOST=HOST))
    assert opened(client) == SIGN_IN_AGAIN


def test_a_removed_device_of_a_business_that_enters_by_pin_leaves_no_session_of_erplora_com_either(client, ana, hub_a):
    with use_hub(hub_a):
        with_pin(ana)
    removed(client, hub_a)
    assert opened(client) == {**SIGN_IN_AGAIN, "device": "shared"}


def test_a_jump_that_failed_on_a_removed_device_asks_again(client, ana, hub_a, fake_saas):
    removed(client, hub_a)
    jump = through_the_jump(client, page(client), HOST)
    fake_saas(status=400, body={"error": {"code": "invalid_code", "message": "Used"}})
    retry = client.post("/auth/callback", {"code": "c1", "next": "/", "state": query(jump)["state"]}, HTTP_HOST=HOST)
    assert query(retry)["error"] == "invalid_code"
    assert till_asks(retry) == SIGN_IN_AGAIN


def test_once_somebody_signs_in_the_device_is_a_known_one_and_asks_no_more(client, hub_a, fake_saas):
    removed(client, hub_a)
    fake_saas()
    enter(client)
    client.cookies.pop("sessionid", None)
    assert opened(client) == {}


def test_another_device_of_the_business_asks_for_nothing(client, ana, hub_a):
    with use_hub(hub_a):
        _remove_devices([a_device(client).pk])  # the lost one; this browser's cookie is the next one's
        a_device(client)
    assert opened(client) == {}
