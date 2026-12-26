"""What of Price lists travels in an export of the business, a backup or a template (BASE-F35): the active price lists,
each with its prices, and the active discount rules, read with Price lists' own lists and written with its own creates,
so that loading the file brings them back as they were. Undoing that load and resetting the app remove them through
Price lists' own deletes, the general list too.

Every test runs against the real apps (Price lists, Inventory, Services, Customers), in business A's own database, as
production does.
"""

import pytest

from apps.pricing.tests.conftest import HUB_DB, in_business_a
from base import blueprint
from base.tenancy.context import use_hub
from base.tenancy.tests.business import A, B
from base.tests.blueprint_round_trip import app_report, call, data_of, exported, loaded_back, owner_of

__all__ = ["in_business_a"]
pytestmark = HUB_DB

APPS = ["inventory", "service", "customer", "pricing"]
FOOD = "restaurant.food"
LIST_FIELDS = (
    "name", "currency", "tax_included", "customer_group_name", "valid_from", "valid_until", "is_default", "is_active",
)  # fmt: skip
RULE_FIELDS = (
    "name", "rule_type", "percent", "amount", "buy_quantity", "get_quantity", "applies_to", "category_name",
    "product_name", "service_name", "customer_group_name", "min_quantity", "valid_from", "valid_until", "priority",
    "is_active",
)  # fmt: skip


@pytest.fixture
def ctx():
    return owner_of(A, "olga")


def a_price_book(ctx):
    """A bar's general list with a volume price for beer, its VIP members' list with the haircut, and four rules: one of
    each type, on a category, a product, a service and a customer group."""
    call(ctx, "customer.group.create", name="VIP")
    call(ctx, "inventory.category.create", name="Drinks")
    call(ctx, "inventory.product.create", name="Beer", sku="BEE", price=250, tax_category_key=FOOD)
    call(ctx, "service.service.create", name="Haircut", price=1800, tax_category_key="service.generic")
    call(ctx, "pricing.price_list.create", code="GEN", name="General", is_default=True, tax_included=True)
    call(ctx, "pricing.price_item.add", price_list="GEN", product="BEE", price=180)
    call(ctx, "pricing.price_item.add", price_list="GEN", product="BEE", price=150, min_quantity="10")
    call(ctx, "pricing.price_list.create", code="VIP", name="VIP prices", customer_group="VIP", tax_included=False,
         valid_from="2026-01-01", valid_until="2026-12-31")
    call(ctx, "pricing.price_item.add", price_list="VIP", service="Haircut", price=1500)
    call(ctx, "pricing.rule.create", code="HAPPY", name="Happy drinks", rule_type="percent", percent="12.5",
         applies_to="category", category="Drinks", valid_from="2026-06-01", valid_until="2026-08-31")
    call(ctx, "pricing.rule.create", code="BEER", name="Beer off", rule_type="fixed", amount=50, applies_to="product",
         product="BEE", min_quantity="2")
    call(ctx, "pricing.rule.create", code="CUT", name="Three for two", rule_type="buy_x_get_y", buy_quantity=2,
         get_quantity=1, applies_to="service", service="Haircut", priority=10)
    call(ctx, "pricing.rule.create", code="TIERS", name="VIP volume", rule_type="tiered", customer_group="VIP",
         tiers=[{"min_quantity": "3", "percent": "5"}, {"min_quantity": "10", "percent": "10"}])


def the_price_book(ctx) -> dict:
    """Every price list with its prices and every rule, as the business reads them, by their code, without ids or
    dates of change."""
    lists = {
        row.code: {name: getattr(row, name) for name in LIST_FIELDS} | {"prices": []}
        for row in call(ctx, "pricing.price_list.list", status="all", limit=100).rows
    }
    for item in call(ctx, "pricing.price_item.list", limit=100).rows:
        lists[item.price_list_code]["prices"].append((item.sku or item.name, item.min_quantity, item.price))
    rules = {
        row.code: {name: getattr(row, name) for name in RULE_FIELDS}
        | {"tiers": [(tier.min_quantity, tier.percent) for tier in row.tiers]}
        for row in call(ctx, "pricing.rule.list", status="all", limit=100).rows
    }
    return {"lists": {code: row | {"prices": sorted(row["prices"])} for code, row in lists.items()}, "rules": rules}


def pricing_parts(report: dict) -> list[tuple]:
    return [(part["key"], part["status"], part["created"]) for part in app_report(report, "pricing")["datasets"]]


def a_bundle(data: dict) -> blueprint.archive.Bundle:
    return blueprint.archive.Bundle(
        manifest=blueprint.archive.manifest(name="Bar", language="en", country="ES", purpose="backup",
                                            created_at="2026-11-28T10:00:00+00:00", vertical="", apps=["pricing"]),
        data=data,
    )


def test_a_backup_brings_back_the_price_lists_with_their_prices_and_the_discount_rules(ctx):
    a_price_book(ctx)
    before = the_price_book(ctx)
    file = exported(ctx, APPS)
    blueprint.removal.reset(ctx, ["pricing"])
    assert the_price_book(ctx) == {"lists": {}, "rules": {}}

    report = loaded_back(ctx, file)

    assert the_price_book(ctx) == before
    assert app_report(report, "pricing")["status"] == "applied"
    assert pricing_parts(report) == [("pricing.price_list", "applied", 2), ("pricing.rule", "applied", 4)]


def test_the_file_names_a_product_by_its_code_and_a_group_a_category_and_a_service_by_their_name(ctx):
    a_price_book(ctx)

    data = data_of(ctx, APPS)

    general, vip = data["pricing.price_list"]
    assert (general["code"], general["is_default"], general["customer_group"]) == ("GEN", True, "")
    assert [(price.get("product"), price["min_quantity"], price["price"]) for price in general["prices"]] == [
        ("BEE", "1.000", 180), ("BEE", "10.000", 150),
    ]
    assert (vip["customer_group"], vip["valid_from"], vip["valid_until"]) == ("VIP", "2026-01-01", "2026-12-31")
    assert [(price.get("service"), price["price"]) for price in vip["prices"]] == [("Haircut", 1500)]
    rules = {rule["code"]: rule for rule in data["pricing.rule"]}
    assert (rules["HAPPY"]["category"], rules["HAPPY"]["percent"]) == ("Drinks", "12.50")
    assert (rules["BEER"]["product"], rules["BEER"]["min_quantity"]) == ("BEE", "2.000")
    assert rules["CUT"]["service"] == "Haircut"
    assert rules["TIERS"]["customer_group"] == "VIP"
    assert rules["TIERS"]["tiers"] == [{"min_quantity": "3", "percent": "5"}, {"min_quantity": "10", "percent": "10"}]


def test_a_rule_whose_product_inventory_just_deleted_travels_by_the_name_it_keeps(ctx):
    """Until Price lists hears of the deletion and switches the rule off, the export does not fail on it."""
    a_price_book(ctx)
    call(ctx, "inventory.product.delete", product="BEE")

    rules = {rule["code"]: rule for rule in data_of(ctx, APPS)["pricing.rule"]}

    assert rules["BEER"]["product"] == "Beer"


def test_a_rule_whose_customer_group_was_just_deleted_stays_out_of_the_file(ctx):
    """Until Price lists hears of the deletion and switches the rule off it applies to nobody: in the file it would
    read as a rule without group, a discount for every customer of the business that loads it."""
    a_price_book(ctx)
    call(ctx, "customer.group.delete", group="VIP")

    rules = [rule["code"] for rule in data_of(ctx, APPS)["pricing.rule"]]

    assert sorted(rules) == ["BEER", "CUT", "HAPPY"]


def test_a_template_carries_them_too_they_are_no_personal_data(ctx):
    a_price_book(ctx)

    data = data_of(ctx, APPS, purpose="template")

    assert [row["code"] for row in data["pricing.price_list"]] == ["GEN", "VIP"]
    assert len(data["pricing.rule"]) == 4


def test_a_deactivated_list_or_rule_stays_out_of_the_file(ctx):
    a_price_book(ctx)
    call(ctx, "pricing.price_list.deactivate", price_list="VIP")
    call(ctx, "pricing.rule.deactivate", rule="CUT")

    data = data_of(ctx, APPS)

    assert [row["code"] for row in data["pricing.price_list"]] == ["GEN"]
    assert sorted(row["code"] for row in data["pricing.rule"]) == ["BEER", "HAPPY", "TIERS"]


def test_loading_the_backup_again_duplicates_nothing_and_says_it_was_already_there_also_once_deactivated(ctx):
    a_price_book(ctx)
    file = exported(ctx, APPS)
    call(ctx, "pricing.price_list.deactivate", price_list="VIP")
    call(ctx, "pricing.rule.deactivate", rule="CUT")
    before = the_price_book(ctx)

    report = loaded_back(ctx, file)

    assert the_price_book(ctx) == before
    lists, rules = app_report(report, "pricing")["datasets"]
    assert (lists["status"], lists["already"], rules["status"], rules["already"]) == ("already", 2, "already", 4)


def test_a_general_list_in_the_file_never_takes_the_mark_from_the_business_s_own_and_the_load_says_so(ctx):
    a_price_book(ctx)
    file = exported(ctx, APPS)
    blueprint.removal.reset(ctx, ["pricing"])
    call(ctx, "pricing.price_list.create", code="OWN", name="Our prices", is_default=True)

    report = loaded_back(ctx, file)

    lists = the_price_book(ctx)["lists"]
    assert (lists["OWN"]["is_default"], lists["GEN"]["is_default"]) == (True, False)
    assert lists["GEN"]["prices"] == [("BEE", 1, 180), ("BEE", 10, 150)]
    [problem] = app_report(report, "pricing")["datasets"][0]["problems"]
    assert problem.startswith("“General”")


def test_a_list_or_a_rule_of_a_customer_group_the_business_lacks_is_refused_and_told_by_its_name(ctx):
    """Never would a group's prices or discount reach every customer: what names a group that is not here does not
    load, and the report names it with Price lists' reason."""
    bundle = a_bundle({
        "pricing.price_list": [{"code": "GOLD", "name": "Gold prices", "customer_group": "Gold", "prices": []}],
        "pricing.rule": [{"code": "GOLD10", "name": "Gold ten", "rule_type": "percent", "percent": "10",
                          "applies_to": "all", "customer_group": "Gold", "tiers": []}],
    })

    result = blueprint.loading.apply(ctx, bundle, apps=None)

    assert the_price_book(ctx) == {"lists": {}, "rules": {}}
    lists, rules = app_report(result.report, "pricing")["datasets"]
    assert (lists["status"], lists["failed"], rules["status"], rules["failed"]) == ("failed", 1, "failed", 1)
    assert lists["problems"][0].startswith("“Gold prices”: ")
    assert rules["problems"][0].startswith("“Gold ten”: ")


def test_a_price_whose_product_is_not_in_the_business_is_left_out_and_told(ctx):
    bundle = a_bundle({
        "pricing.price_list": [{"code": "GEN", "name": "General", "prices": [{"product": "GONE-1", "min_quantity": "1",
                                                                              "price": 180}]}],
    })

    result = blueprint.loading.apply(ctx, bundle, apps=None)

    assert the_price_book(ctx)["lists"]["GEN"]["prices"] == []
    [lists] = app_report(result.report, "pricing")["datasets"]
    assert (lists["status"], lists["created"]) == ("partial", 1)
    assert lists["problems"][0].startswith("“General · GONE-1”: ")


def test_undoing_the_load_removes_the_lists_and_rules_it_made_the_general_list_too(ctx):
    a_price_book(ctx)
    bundle = blueprint.archive.read_base64(exported(ctx, APPS))
    blueprint.removal.reset(ctx, ["pricing"])
    result = blueprint.loading.apply(ctx, bundle, apps=None)
    assert (len(result.created["pricing.price_list"]), len(result.created["pricing.rule"])) == (2, 4)

    undone = blueprint.removal.undo(ctx, result.created)

    assert the_price_book(ctx) == {"lists": {}, "rules": {}}
    [pricing] = [app for app in undone["apps"] if app["id"] == "pricing"]
    assert (pricing["removed"], pricing["failed"]) == (6, 0)


def test_resetting_price_lists_removes_the_general_list_too_and_leaves_the_deactivated_ones_and_inventory(ctx):
    a_price_book(ctx)
    call(ctx, "pricing.rule.deactivate", rule="CUT")

    [section] = [app for app in blueprint.removal.reset_plan(ctx) if app["id"] == "pricing"]
    done = blueprint.removal.reset(ctx, ["pricing"])

    assert [(part["key"], part["rows"]) for part in section["datasets"]] == [("pricing.price_list", 2), ("pricing.rule", 3)]
    assert done["apps"] == [{"id": "pricing", "label": "Price Lists", "removed": 5, "failed": 0, "problems": []}]
    book = the_price_book(ctx)
    assert (book["lists"], list(book["rules"])) == ({}, ["CUT"])
    assert call(ctx, "inventory.product.list", limit=1).total == 1


def test_settings_data_lists_the_price_lists_and_the_rules_as_what_price_lists_lets_travel(ctx):
    a_price_book(ctx)

    apps = {app.id: app for app in call(ctx, "base.dataset.list").apps}

    lists, rules = apps["pricing"].datasets
    assert (lists.key, lists.label, lists.rows, lists.personal) == ("pricing.price_list", "Price lists", 2, False)
    assert (rules.key, rules.label, rules.rows, rules.personal) == ("pricing.rule", "Discount rules", 4, False)


def test_the_price_lists_and_rules_load_after_what_they_name(ctx):
    order = [dataset.key for dataset in blueprint.datasets.every_dataset()]

    for named in ("inventory.category", "inventory.product", "service.service", "customer.group"):
        assert order.index(named) < order.index("pricing.price_list") < order.index("pricing.rule")


def test_a_backup_of_business_b_carries_its_lists_and_none_of_business_a_s(ctx, hub_b):
    a_price_book(ctx)
    with use_hub(hub_b):
        theirs = owner_of(B, "bea")
        call(theirs, "pricing.price_list.create", code="TERRACE", name="Terrace")

        data = data_of(theirs, ["pricing"])

    assert [row["code"] for row in data["pricing.price_list"]] == ["TERRACE"]
    assert "pricing.rule" not in data


def two_cuts(ctx) -> dict:
    """«Cut» for women and «Cut» for men, by their category."""
    for category in ("Women", "Men"):
        call(ctx, "service.category.create", name=category)
        call(ctx, "service.service.create", name="Cut", category=category, price=3000, tax_category_key="service.generic")
    return {row.category_name: row.id for row in call(ctx, "service.service.list", limit=100).rows}


@pytest.mark.parametrize("category", ["Women", "Men"])
def test_the_prices_and_the_rule_of_one_of_two_services_named_alike_come_back_on_their_own_service(ctx, category):
    cuts = two_cuts(ctx)
    call(ctx, "pricing.price_list.create", code="VIP", name="VIP clients")
    call(ctx, "pricing.price_item.add", price_list="VIP", service_id=cuts["Women"], price=4000)
    call(ctx, "pricing.price_item.add", price_list="VIP", service_id=cuts["Men"], price=1800)
    call(ctx, "pricing.rule.create", code="XMAS", name="Christmas cut", rule_type="percent", percent="10",
         applies_to="service", service_id=cuts[category])
    file = exported(ctx, APPS)
    blueprint.removal.reset(ctx, ["pricing"])

    report = loaded_back(ctx, file)

    prices = {item.service_id: item.price for item in call(ctx, "pricing.price_item.list", limit=100).rows}
    assert prices == {cuts["Women"]: 4000, cuts["Men"]: 1800}
    [rule] = call(ctx, "pricing.rule.list", limit=100).rows
    assert rule.service_id == cuts[category]
    assert pricing_parts(report) == [("pricing.price_list", "applied", 1), ("pricing.rule", "applied", 1)]
