"""The delivery zones' list (``online_order.delivery_zone.list``): each zone with its postal codes, its minimum and its
fee, by name, a page at a time; whoever changes the settings reads it, and each business has its own. One zone by its
id (``online_order.delivery_zone.get``) is what names it on the assistant's card."""

import uuid

import pytest
from live.errors import NotFound, PermissionDenied
from live.operations import get
from pydantic import ValidationError

from base import assistant
from base.tenancy.context import use_hub

from .conftest import HUB_DB, B, ctx_for, make_delivery_zone, run

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


def zones(data: dict | None = None, ctx=None):
    return run("online_order.delivery_zone.list", data, ctx)


def test_without_zones_the_list_is_empty():
    page = zones()
    assert (page.rows, page.total, page.limit, page.offset) == ([], 0, 50, 0)


def test_each_zone_by_name_with_its_postal_codes_in_order_its_minimum_and_its_fee():
    north = make_delivery_zone("North", "28035", "28029", minimum_order=2000, delivery_fee=0)
    centre = make_delivery_zone("Centre", "28012", "28001", minimum_order=1500, delivery_fee=250)
    rows = [row.model_dump() for row in zones().rows]
    assert rows == [
        {
            "id": centre.id,
            "name": "Centre",
            "postal_codes": ["28001", "28012"],
            "minimum_order": 1500,
            "delivery_fee": 250,
        },
        {"id": north.id, "name": "North", "postal_codes": ["28029", "28035"], "minimum_order": 2000, "delivery_fee": 0},
    ]


def test_a_page_at_a_time():
    for name in ("C", "A", "B"):
        make_delivery_zone(name, name)
    page = zones({"limit": 1, "offset": 1})
    assert ([row.name for row in page.rows], page.total, page.limit, page.offset) == (["B"], 3, 1, 1)
    with pytest.raises(ValidationError):
        zones({"limit": 101})


@pytest.mark.parametrize("role", ["hub_manager", "hub_employee"])
def test_only_the_owner_and_the_admin_read_them(role):
    with pytest.raises(PermissionDenied):
        zones(ctx=ctx_for(role))


def test_each_business_reads_its_own(hub_b):
    make_delivery_zone("Centre", "28001")
    with use_hub(hub_b):
        assert zones(ctx=ctx_for(scope=B)).rows == []
    assert [row.name for row in zones().rows] == ["Centre"]


def test_one_zone_by_its_id_and_one_that_does_not_exist():
    centre = make_delivery_zone("Centre", "28012", "28001", delivery_fee=250)
    read = run("online_order.delivery_zone.get", {"id": str(centre.id)})
    assert (read.name, read.postal_codes, read.delivery_fee) == ("Centre", ["28001", "28012"], 250)
    with pytest.raises(NotFound) as missing:
        run("online_order.delivery_zone.get", {"id": str(uuid.uuid7())})
    assert missing.value.code == "online_order.delivery_zone_not_found"
    with pytest.raises(PermissionDenied):
        run("online_order.delivery_zone.get", {"id": str(centre.id)}, ctx_for("hub_manager"))


def test_the_assistant_s_card_names_the_zone_and_says_its_postal_codes_one_by_one():
    centre = make_delivery_zone("Centro", "28001")
    change = {"id": str(centre.id), "postal_codes": ["28001", "28012"]}
    card = assistant.cards.card(get("online_order.delivery_zone.update"), change, "es", ctx_for())
    shown = {field["name"]: field for field in card["fields"]}
    assert shown["id"]["value"] == "Centro"
    assert (shown["postal_codes"]["value"], shown["postal_codes"].get("named")) == (["28001", "28012"], True)
