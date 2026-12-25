"""An entry held back (``base.entry_hold``) on a browser whose device the business removes while it waits."""

import pytest
from django.test import Client
from django.utils import timezone

from base import access
from base.models import Hub
from base.models.access import TrustedDevice
from base.services.devices import _remove_devices
from base.tenancy.context import use_hub
from base.tests.test_access_account import enter
from base.tests.test_auth_views import ON_HUB_A
from base.tests.test_entry_views import enter_anyway, held, me

pytestmark = ON_HUB_A


@pytest.fixture(autouse=True)
def the_place_is_taken(fake_saas, hub_a):
    """A plan of one device, and another browser signed in: the next entry waits."""
    fake_saas()
    Hub.objects.filter(pk=hub_a.pk).update(state={"plan": {"max_devices": 1}})
    enter(Client())


def known(client, hub) -> TrustedDevice:
    """``client``'s browser as a device of ``hub``."""
    token = access.new_device_token()
    client.cookies[access.DEVICE_COOKIE] = token
    with use_hub(hub):
        return TrustedDevice.objects.create(token_digest=access.token_digest(token), last_entry_at=timezone.now())


def remove(device: TrustedDevice, hub) -> None:
    with use_hub(hub):
        _remove_devices([device.pk])


def test_an_entry_waiting_when_its_device_is_removed_opens_nothing(hub_a):
    lost = Client()
    device = known(lost, hub_a)
    enter(lost)
    assert held(lost).json()["held"] is True
    remove(device, hub_a)
    assert held(lost).json() == {"held": False}
    assert enter_anyway(lost).status_code == 404
    assert me(lost) is None


def test_whoever_signs_in_on_a_removed_device_and_waits_enters(hub_a):
    lost = Client()
    remove(known(lost, hub_a), hub_a)
    enter(lost)
    assert enter_anyway(lost).status_code == 200
    assert me(lost) is not None


def test_a_browser_whose_device_cookie_did_not_come_with_the_way_back_still_enters(hub_a):
    # A form posted from another site brings no ``Lax`` cookie: locally erplora.com is one.
    lost = Client()
    remove(known(lost, hub_a), hub_a)
    token = lost.cookies.pop(access.DEVICE_COOKIE).value
    enter(lost)
    lost.cookies[access.DEVICE_COOKIE] = token
    assert enter_anyway(lost).status_code == 200
