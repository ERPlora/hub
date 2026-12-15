"""The schemas of the links of a group: what one hangs from and what a reaction to Inventory takes (422 per field)."""

import uuid

from apps.modifier.schemas.fields import A_CATEGORY, A_PRODUCT
from apps.modifier.schemas.links import DropIn, LinkCatalogIn, LinkIn, LinkRefIn, LinkReplaceIn

from .schema_checks import refused


def test_a_link_hangs_a_group_from_exactly_one_product_or_category():
    assert (
        LinkIn.model_validate({"group": "Sauces", "product": "BUR-01"}).product
        == "BUR-01"
    )
    assert (
        LinkIn.model_validate({"group": "Sauces", "category": "Mains"}).category
        == "Mains"
    )
    assert refused(LinkIn, group="Sauces") == {"__all__"}
    assert refused(LinkIn, group="Sauces", product="BUR-01", category="Mains") == {
        "__all__"
    }
    assert refused(LinkIn, product="BUR-01") == {"__all__"}
    assert LinkRefIn.model_validate({"id": str(uuid.uuid7())}).group is None
    assert refused(LinkRefIn, group="Sauces") == {"__all__"}


def test_a_reaction_takes_the_inventory_payload_as_it_is():
    row = uuid.uuid7()
    assert (
        DropIn.model_validate({"id": str(row), "sku": "BUR", "name": "Burger"}).id
        == row
    )


def test_replacing_names_a_group_and_takes_both_lists_empty_by_default():
    burger, mains = uuid.uuid7(), uuid.uuid7()
    replaced = LinkReplaceIn.model_validate({"group": "Sauces", "product_ids": [str(burger)], "category_ids": [str(mains)]})
    assert (replaced.product_ids, replaced.category_ids) == ([burger], [mains])
    # Both empty: the group stops applying to anything.
    emptied = LinkReplaceIn.model_validate({"group_id": str(uuid.uuid7())})
    assert (emptied.product_ids, emptied.category_ids) == ([], [])
    assert refused(LinkReplaceIn, product_ids=[str(burger)]) == {"__all__"}
    assert refused(LinkReplaceIn, group="Sauces", product_ids=["burger"]) == {"product_ids.0"}
    assert refused(LinkReplaceIn, group="Sauces", products=[str(burger)]) == {"products"}


def test_the_card_names_every_product_and_every_category_of_a_replacement():
    """Each id of both lists is named on the assistant's card as the screens name it, never shown as sent."""
    schema = LinkReplaceIn.model_json_schema()
    items = {name: schema["properties"][name]["items"] for name in ("product_ids", "category_ids")}
    assert items["product_ids"]["refers"] == A_PRODUCT["refers"]
    assert items["category_ids"]["refers"] == A_CATEGORY["refers"]


def test_the_catalog_is_read_for_a_group_or_for_none():
    assert LinkCatalogIn.model_validate({}).group_id is None
    group = uuid.uuid7()
    assert LinkCatalogIn.model_validate({"group_id": str(group)}).group_id == group
    assert refused(LinkCatalogIn, group="Sauces") == {"group"}
