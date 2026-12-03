"""The delivery zones: each with its postal codes, and a postal code in one zone at most, which the database keeps."""

import uuid

import pytest
from django.db import IntegrityError
from live.operations import atomic

from apps.online_order.models import DeliveryPostalCode, DeliveryZone, Settings

from .conftest import HUB_DB
from .conftest import make_delivery_zone as zone

pytestmark = [HUB_DB, pytest.mark.usefixtures("hub_a")]


def test_a_zone_keeps_its_postal_codes_its_minimum_and_its_fee():
    centre = zone("Centre", "28001", "28002", minimum_order=1500, delivery_fee=250)
    centre.refresh_from_db()
    assert (centre.name, centre.minimum_order, centre.delivery_fee) == ("Centre", 1500, 250)
    assert sorted(centre.postal_codes.values_list("postal_code", flat=True)) == ["28001", "28002"]
    assert centre.id.version == 7
    assert DeliveryPostalCode.objects.get(postal_code="28001").id.version == 7


def test_a_postal_code_is_in_one_zone_at_most():
    zone("Centre", "28001")
    with pytest.raises(IntegrityError), atomic():
        zone("North", "28001")
    assert list(DeliveryZone.objects.values_list("name", flat=True)) == ["Centre"]


def test_deleting_a_zone_frees_its_postal_codes():
    zone("Centre", "28001").delete()
    assert DeliveryPostalCode.objects.count() == 0
    assert zone("North", "28001").postal_codes.count() == 1


def test_orders_ahead_for_delivery_come_off_from_the_factory():
    assert Settings().delivery_orders is False
    assert Settings.objects.create(id=uuid.uuid7()).delivery_orders is False
