"""Creating, changing and deleting the delivery zones (``online_order.delivery_zone.*``): a zone has a name and at
least one postal code, written as the business types them and kept without spaces and in capitals; a postal code is in
one zone at most; a write changes only what it sends and records its event; whoever changes the settings does it, and
each business has its own."""

import uuid

import pytest
from live.errors import Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent
from pydantic import ValidationError

from apps.online_order.models import DeliveryPostalCode, DeliveryZone
from base.tenancy.context import use_hub

from .conftest import HUB_DB, B, ctx_for, make_delivery_zone, run

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


def create(data: dict, ctx=None):
    return run("online_order.delivery_zone.create", data, ctx)


def update(data: dict, ctx=None):
    return run("online_order.delivery_zone.update", data, ctx)


def delete(zone_id, ctx=None):
    return run("online_order.delivery_zone.delete", {"id": str(zone_id)}, ctx)


def events() -> list[tuple[str, dict]]:
    found = OutboxEvent.objects.filter(name__startswith="online_order.delivery_zone.").order_by("created_at", "id")
    return list(found.values_list("name", "payload"))


def codes() -> dict[str, str]:
    return dict(DeliveryPostalCode.objects.values_list("postal_code", "zone__name"))


def test_a_zone_is_created_with_its_postal_codes_without_spaces_in_capitals_and_once_each():
    made = create(
        {
            "name": " Centre ",
            "postal_codes": ["28012", " 28001", "sw1a 1aa", "28001 "],
            "minimum_order": 1500,
            "delivery_fee": 250,
        }
    )
    assert made.model_dump() == {
        "id": made.id,
        "name": "Centre",
        "postal_codes": ["28001", "28012", "SW1A1AA"],
        "minimum_order": 1500,
        "delivery_fee": 250,
    }
    assert codes() == {"28001": "Centre", "28012": "Centre", "SW1A1AA": "Centre"}
    assert events() == [("online_order.delivery_zone.created", {"id": str(made.id)})]


def test_without_a_minimum_or_a_fee_both_are_zero():
    made = create({"name": "Centre", "postal_codes": ["28001"]})
    assert (made.minimum_order, made.delivery_fee) == (0, 0)


@pytest.mark.parametrize(
    ("data", "field"),
    [
        ({"name": " ", "postal_codes": ["28001"]}, "name"),
        ({"name": "Centre", "postal_codes": []}, "postal_codes"),
        ({"name": "Centre", "postal_codes": [" ", ""]}, "postal_codes"),
        ({"name": "Centre", "postal_codes": ["28001-12345"]}, "postal_codes"),
        ({"name": "Centre", "postal_codes": ["28001"], "delivery_fee": -1}, "delivery_fee"),
        ({"name": "Centre", "postal_codes": ["28001"], "minimum_order": -1}, "minimum_order"),
    ],
)
def test_a_zone_without_a_name_or_a_postal_code_is_refused_by_its_field(data, field):
    with pytest.raises(ValidationError) as refused:
        create(data)
    assert {error["loc"][0] for error in refused.value.errors()} == {field}
    assert DeliveryZone.objects.count() == 0


def test_a_postal_code_of_another_zone_is_refused_naming_both_and_nothing_is_saved():
    make_delivery_zone("Centre", "28001")
    with pytest.raises(Conflict) as refused:
        create({"name": "North", "postal_codes": ["28029", "28001"]})
    assert refused.value.code == "online_order.postal_code_taken"
    assert str(refused.value) == "The postal code 28001 is already in the zone Centre."
    assert refused.value.fields == {"postal_codes": str(refused.value)}
    assert (list(DeliveryZone.objects.values_list("name", flat=True)), codes()) == (["Centre"], {"28001": "Centre"})
    assert events() == []


def test_a_change_changes_only_what_it_sends_and_a_zone_keeps_its_own_postal_codes():
    centre = create(
        {"name": "Centre", "postal_codes": ["28001", "28002"], "minimum_order": 1500, "delivery_fee": 250}
    )
    changed = update({"id": str(centre.id), "postal_codes": ["28002", "28012"], "delivery_fee": 300})
    assert changed.model_dump() == {
        "id": centre.id,
        "name": "Centre",
        "postal_codes": ["28002", "28012"],
        "minimum_order": 1500,
        "delivery_fee": 300,
    }
    renamed = update({"id": str(centre.id), "name": "Old town", "minimum_order": 0})
    kept = ("Old town", ["28002", "28012"], 0, 300)
    assert (renamed.name, renamed.postal_codes, renamed.minimum_order, renamed.delivery_fee) == kept
    assert codes() == {"28002": "Old town", "28012": "Old town"}
    assert [name for name, _ in events()] == ["online_order.delivery_zone.created"] + [
        "online_order.delivery_zone.updated"
    ] * 2
    assert events()[-1][1] == {"id": str(centre.id)}


def test_a_change_cannot_take_another_zone_s_postal_code():
    make_delivery_zone("Centre", "28001")
    north = make_delivery_zone("North", "28029")
    with pytest.raises(Conflict) as refused:
        update({"id": str(north.id), "postal_codes": ["28029", "28001"]})
    assert str(refused.value) == "The postal code 28001 is already in the zone Centre."
    assert codes() == {"28001": "Centre", "28029": "North"}


def test_a_zone_that_does_not_exist_is_not_found():
    for write in (lambda: update({"id": str(uuid.uuid7()), "delivery_fee": 100}), lambda: delete(uuid.uuid7())):
        with pytest.raises(NotFound) as missing:
            write()
        assert missing.value.code == "online_order.delivery_zone_not_found"


def test_deleting_a_zone_frees_its_postal_codes_for_another():
    centre = make_delivery_zone("Centre", "28001")
    assert delete(centre.id).id == centre.id
    assert (DeliveryZone.objects.count(), codes()) == (0, {})
    assert events() == [("online_order.delivery_zone.deleted", {"id": str(centre.id)})]
    assert create({"name": "North", "postal_codes": ["28001"]}).postal_codes == ["28001"]


@pytest.mark.parametrize("role", ["hub_manager", "hub_employee"])
def test_only_the_owner_and_the_admin_change_them(role):
    centre = make_delivery_zone("Centre", "28001")
    for write in (
        lambda: create({"name": "North", "postal_codes": ["28029"]}, ctx_for(role)),
        lambda: update({"id": str(centre.id), "delivery_fee": 100}, ctx_for(role)),
        lambda: delete(centre.id, ctx_for(role)),
    ):
        with pytest.raises(PermissionDenied):
            write()
    assert (DeliveryZone.objects.get().delivery_fee, events()) == (0, [])


def test_each_business_has_its_own_zones_and_postal_codes(hub_b):
    centre = make_delivery_zone("Centre", "28001")
    with use_hub(hub_b):
        assert create({"name": "Centre B", "postal_codes": ["28001"]}, ctx_for(scope=B)).postal_codes == ["28001"]
        with pytest.raises(NotFound):
            update({"id": str(centre.id), "delivery_fee": 100}, ctx_for(scope=B))
        assert codes() == {"28001": "Centre B"}
    assert (codes(), DeliveryZone.objects.get().delivery_fee) == ({"28001": "Centre"}, 0)
