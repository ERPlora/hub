"""The reads that find what a write of Price lists takes by the words a person said, as that write finds it: the list a
price goes in, the price a removal takes, and the product, the service, the category and the customer group a price or
a rule is for. One record fits: its id and its name; several: the refusal that names them; none: the refusal the write
gives; a datum that may be left out finds nothing when it is (hub#3364, BASE-F97)."""

import dataclasses
import uuid

import pytest
from live.context import Scope
from pydantic import ValidationError
from live.errors import AppInactive, Conflict, NotFound, PermissionDenied
from live.operations import INTERNAL, get, registry

from base.tenancy.context import use_hub

from .conftest import (
    HUB_DB,
    ctx_for,
    make_category,
    make_group,
    make_item,
    make_list,
    make_product,
    make_service,
)

pytestmark = HUB_DB

#: Each read, with words it is asked to find.
SAID = {
    "pricing.price_list.find": {"price_list": "hot"},
    "pricing.price_item.find": {"price_list": "hot", "product": "Shampoo"},
    "pricing.catalog.product": {"product": "Shampoo"},
    "pricing.catalog.service": {"service": "Haircut"},
    "pricing.catalog.category": {"category": "Hair care"},
    "pricing.catalog.group": {"customer_group": "VIP members"},
}
READS = tuple(SAID)


def run(name: str, data: dict, ctx=None):
    op = get(name)
    return op(ctx or ctx_for(), op.input.model_validate(data))


def found(read: str, data: dict) -> tuple:
    answer = run(read, data)
    return answer.id, answer.name


def refused(read: str, data: dict) -> str:
    with pytest.raises((Conflict, NotFound)) as refusal:
        run(read, data)
    return refusal.value.code


@pytest.mark.parametrize("read", READS)
def test_each_read_is_no_tool_of_the_assistant_nor_a_route_and_asks_to_see_prices(read):
    op = registry[read]
    assert (op.kind, op.ai, op.expose_api, op.permission) == ("query", INTERNAL, False, "pricing.view")


@pytest.mark.parametrize("read", READS)
def test_whoever_may_not_see_prices_hears_so_before_anything_is_found(read):
    """The gestoría sees no price list: none of these reads tells it which record the words fit."""
    with pytest.raises(PermissionDenied) as refusal:
        run(read, SAID[read], ctx_for("hub_accountant"))
    assert refusal.value.permission == "pricing.view"


# ── The list a price goes in ──────────────────────────────────────────────────────────────────────────────────────────


def test_a_list_is_found_by_its_code_its_name_or_part_of_it():
    hotels = make_list("HOTEL", "Hotels")
    make_list("SUM-A", "Summer prices")
    make_list("SUM-B", "Summer deals")
    assert found("pricing.price_list.find", {"price_list": "hot"}) == (hotels.pk, "Hotels")
    assert found("pricing.price_list.find", {"price_list": "hotel"}) == (hotels.pk, "Hotels")
    assert found("pricing.price_list.find", {"price_list_id": str(hotels.pk)}) == (hotels.pk, "Hotels")
    assert refused("pricing.price_list.find", {"price_list": "summer"}) == "pricing.ambiguous_price_list"
    assert refused("pricing.price_list.find", {"price_list": "Winter"}) == "pricing.price_list_not_found"


def test_a_list_is_always_said_as_the_price_it_goes_in_needs_one():
    with pytest.raises(ValidationError) as missing:
        get("pricing.price_list.find").input.model_validate({})
    assert [error["loc"] for error in missing.value.errors()] == [("price_list",)]


def test_a_list_of_another_business_is_nobody_in_this_one(hub_a, hub_b):
    with use_hub(hub_b):
        make_list("HOTEL", "Hotels")
        theirs = ctx_for(scope=Scope("host", hub_b.slug))
        assert run("pricing.price_list.find", {"price_list": "hot"}, theirs).name == "Hotels"  # positive control
    with use_hub(hub_a), pytest.raises(NotFound) as refusal:
        run("pricing.price_list.find", {"price_list": "hot"}, ctx_for(scope=Scope("host", hub_a.slug)))
    assert refusal.value.code == "pricing.price_list_not_found"


# ── The price a removal takes ─────────────────────────────────────────────────────────────────────────────────────────


@pytest.fixture
def wholesale():
    """«Wholesale» prices the shampoo from 1 and from 10, and the haircut by the copy of its name."""
    price_list = make_list("MAYOR", "Wholesale")
    shampoo = make_product("Shampoo", "SH-1")
    return {
        "one": make_item(price_list, shampoo, price=1200),
        "ten": make_item(price_list, shampoo, price=1000, min_quantity="10"),
        "haircut": make_item(price_list, None, price=1500, service_id=uuid.uuid7(), service_name="Haircut"),
    }


def test_a_price_is_found_by_its_list_its_article_and_its_from_quantity(wholesale):
    item = run("pricing.price_item.find", {"price_list": "whole", "product": "sham"})
    assert (item.id, item.label, item.price_list_name, item.name) == (
        wholesale["one"].pk, "Shampoo · Wholesale", "Wholesale", "Shampoo",
    )
    by_ten = run("pricing.price_item.find", {"price_list": "MAYOR", "product": "SH-1", "min_quantity": "10"})
    assert (by_ten.id, by_ten.label) == (wholesale["ten"].pk, "Shampoo · Wholesale · from 10")
    assert run("pricing.price_item.find", {"id": str(wholesale["ten"].pk)}).id == wholesale["ten"].pk


def test_a_price_of_a_service_is_found_by_the_copy_of_its_name_as_removing_finds_it(wholesale):
    """With Services off a price of a service is still removed: by the name the price keeps."""
    item = run("pricing.price_item.find", {"price_list": "MAYOR", "service": "haircut"})
    assert (item.id, item.name) == (wholesale["haircut"].pk, "Haircut")


def test_a_price_no_list_or_article_fits_or_several_do_is_refused(wholesale):
    make_product("Shampoo dry", "SH-2")
    assert refused("pricing.price_item.find", {"price_list": "MAYOR", "product": "sham"}) == "inventory.product_ambiguous"
    assert refused("pricing.price_item.find", {"price_list": "MAYOR", "product": "SH-2"}) == "pricing.price_item_not_found"
    assert refused(
        "pricing.price_item.find", {"price_list": "MAYOR", "product": "SH-1", "min_quantity": "5"}
    ) == "pricing.price_item_not_found"
    assert refused("pricing.price_item.find", {"price_list": "Retail", "product": "SH-1"}) == "pricing.price_list_not_found"


# ── The product, the category and the customer group a price or a rule is for ─────────────────────────────────────────


def test_the_product_is_found_by_its_sku_or_its_name_and_none_said_finds_nothing():
    shampoo = make_product("Shampoo", "SH-1")
    make_product("Shampoo dry", "SH-2")
    make_product("Conditioner", "CO-1", is_deleted=True)
    read = "pricing.catalog.product"
    assert found(read, {"product": "sh-1"}) == (shampoo.pk, "Shampoo")
    assert found(read, {"product": "shampoo"}) == (shampoo.pk, "Shampoo")
    assert found(read, {"product_id": str(shampoo.pk)}) == (shampoo.pk, "Shampoo")
    assert found(read, {}) == (None, "")
    assert refused(read, {"product": "sham"}) == "inventory.product_ambiguous"
    # A deleted product gets no price nor rule: it is nobody, as for the write.
    assert refused(read, {"product": "Conditioner"}) == "not_found"


def test_the_category_is_found_by_its_name_and_none_said_finds_nothing():
    hair = make_category("Hair care")
    make_category("Hair colour")
    read = "pricing.catalog.category"
    assert found(read, {"category": "hair care"}) == (hair.pk, "Hair care")
    assert found(read, {"category": "care"}) == (hair.pk, "Hair care")
    assert found(read, {"category_id": str(hair.pk)}) == (hair.pk, "Hair care")
    assert found(read, {}) == (None, "")
    assert refused(read, {"category": "hair"}) == "inventory.category_ambiguous"
    assert refused(read, {"category": "Nails"}) == "not_found"


def test_the_customer_group_is_found_by_its_whole_name_and_none_said_finds_nothing():
    vip = make_group("VIP members")
    make_group("Old club", is_active=False)
    make_group("old club", is_active=False)
    read = "pricing.catalog.group"
    assert found(read, {"customer_group": "vip members"}) == (vip.pk, "VIP members")
    assert found(read, {"customer_group_id": str(vip.pk)}) == (vip.pk, "VIP members")
    assert found(read, {}) == (None, "")
    assert found(read, {"customer_group_id": None}) == (None, "")
    assert refused(read, {"customer_group": "old club"}) == "customer.group_ambiguous"
    assert refused(read, {"customer_group": "VIP"}) == "customer.group_unavailable"


# ── The service a price or a rule is for, through Services' own read ──────────────────────────────────────────────────


def test_the_service_is_found_as_services_finds_it_and_none_said_finds_nothing():
    haircut = make_service("Haircut")
    make_service("Hair colour")
    read = "pricing.catalog.service"
    assert found(read, {"service": "haircut"}) == (haircut.id, "Haircut")
    assert found(read, {"service_id": str(haircut.id)}) == (haircut.id, "Haircut")
    assert found(read, {}) == (None, "")
    assert refused(read, {"service": "hair"}) == "service.service_ambiguous"
    assert refused(read, {"service": "Manicure"}) == "service.service_not_found"


def test_whoever_may_not_see_services_hears_so_before_a_service_is_found():
    """The write reads the service through Services as the person: so does the read, and nothing said asks nothing."""
    make_service("Haircut")
    prices_only = ctx_for(permissions={"pricing.view", "pricing.manage"})
    with pytest.raises(PermissionDenied) as refusal:
        run("pricing.catalog.service", {"service": "haircut"}, prices_only)
    assert refusal.value.permission == "service.view_service"
    assert run("pricing.catalog.service", {}, prices_only).id is None


def test_with_services_off_the_service_is_refused_as_the_write_refuses_it(monkeypatch):
    make_service("Haircut")

    def off(ctx, data):
        raise AppInactive("Services is off.")

    monkeypatch.setitem(registry, "service.service.get", dataclasses.replace(registry["service.service.get"], fn=off))
    assert refused("pricing.catalog.service", {"service": "haircut"}) == "pricing.services_unavailable"
