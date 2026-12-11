"""A write of Price lists that takes a price list, a price, a discount rule, a product, a service, a category or a
customer group by the words a person said shows on its card the one it found, never only those words: «put the shampoo
at 15 in the hotels' one» says «Price list: Hotels» and «Product: Shampoo». The card reads each of them as the write
will find it, and the write checks them with that same read before any card: words several fit, or none, draw no card
and the model asks which one; and the yes holds only for what the card showed (hub#3364, PRICING-F02, PRICING-F03,
PRICING-F04, PRICING-F05, PRICING-F07, PRICING-F08, PRICING-F10, PRICING-F11, PRICING-F12, PRICING-F16, PRICING-F17,
BASE-F97)."""

import pytest
from live.operations import get

from apps.pricing.models import DiscountRule
from base import assistant
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

from .conftest import (
    HUB_DB,
    ctx_for,
    make_category,
    make_group,
    make_item,
    make_list,
    make_product,
    make_rule,
    make_service,
)

pytestmark = HUB_DB

A_RULE = {"code": "NEW", "name": "New", "rule_type": "percent", "percent": "10"}


@pytest.fixture
def shop():
    """A salon's Price lists: «Hotels» prices the shampoo and the haircut; the rule «Happy hour»; the category «Hair
    care»; the customer group «VIP members»; the service «Haircut»."""
    hotels = make_list("HOTEL", "Hotels")
    shampoo = make_product("Shampoo", "SH-1")
    haircut = make_service("Haircut")
    make_item(hotels, shampoo, price=1200)
    make_item(hotels, None, price=1500, service_id=haircut.id, service_name="Haircut")
    make_category("Hair care")
    make_group("VIP members")
    return {"hotels": hotels, "rule": make_rule("HH", name="Happy hour")}


def found_cases(shop: dict) -> list[tuple[str, dict, dict]]:
    """Each write with what a person says of its records, and what its card says of each: the one it finds."""
    hotels, found_hotels = {"price_list": "hot"}, {"price_list": "Hotels"}
    happy, found_happy = {"rule": "happy"}, {"rule": "Happy hour"}
    vip, found_vip = {"customer_group": "vip members"}, {"customer_group": "VIP members"}
    return [
        ("pricing.price_list.activate", hotels, found_hotels),
        ("pricing.price_list.deactivate", hotels, found_hotels),
        ("pricing.price_list.delete", hotels, found_hotels),
        ("pricing.price_list.set_default", hotels, found_hotels),
        ("pricing.price_list.update", {**hotels, **vip}, {**found_hotels, **found_vip}),
        ("pricing.price_list.create", {"code": "NEW", "name": "New", **vip}, found_vip),
        ("pricing.price_item.add", {**hotels, "product": "sham", "price": 1500}, {**found_hotels, "product": "Shampoo"}),
        ("pricing.price_item.add", {**hotels, "service": "cut", "price": 1500}, {**found_hotels, "service": "Haircut"}),
        (
            "pricing.price_item.add",
            {"price_list_id": str(shop["hotels"].pk), "product": "sham", "price": 1500},
            {"price_list_id": "Hotels", "product": "Shampoo"},
        ),
        ("pricing.price_item.remove", {**hotels, "product": "sham"}, {**found_hotels, "product": "Shampoo"}),
        ("pricing.price_item.remove", {**hotels, "service": "haircut"}, {**found_hotels, "service": "Haircut"}),
        ("pricing.rule.activate", happy, found_happy),
        ("pricing.rule.deactivate", happy, found_happy),
        ("pricing.rule.delete", happy, found_happy),
        (
            "pricing.rule.create",
            {**A_RULE, "applies_to": "category", "category": "care", **vip},
            {"category": "Hair care", **found_vip},
        ),
        ("pricing.rule.create", {**A_RULE, "applies_to": "product", "product": "sham"}, {"product": "Shampoo"}),
        ("pricing.rule.create", {**A_RULE, "applies_to": "service", "service": "cut"}, {"service": "Haircut"}),
        (
            "pricing.rule.update",
            {**happy, "applies_to": "category", "category": "care", **vip},
            {**found_happy, "category": "Hair care", **found_vip},
        ),
        ("pricing.rule.update", {**happy, "applies_to": "product", "product": "sham"}, {**found_happy, "product": "Shampoo"}),
        ("pricing.rule.update", {**happy, "applies_to": "service", "service": "cut"}, {**found_happy, "service": "Haircut"}),
        (
            "pricing.rule.update",
            {"id": str(shop["rule"].pk), "applies_to": "product", "product": "sham"},
            {"id": "Happy hour", "product": "Shampoo"},
        ),
    ]


#: What a person says of each write's records that several of them fit, and the refusal the model hears instead of a
#: card.
SEVERAL = [
    ("pricing.price_list.activate", {"price_list": "summer"}, "pricing.ambiguous_price_list"),
    ("pricing.price_list.deactivate", {"price_list": "summer"}, "pricing.ambiguous_price_list"),
    ("pricing.price_list.delete", {"price_list": "summer"}, "pricing.ambiguous_price_list"),
    ("pricing.price_list.set_default", {"price_list": "summer"}, "pricing.ambiguous_price_list"),
    ("pricing.price_list.update", {"price_list": "summer", "name": "Sun"}, "pricing.ambiguous_price_list"),
    ("pricing.price_list.update", {"price_list": "hot", "customer_group": "old club"}, "customer.group_ambiguous"),
    ("pricing.price_list.create", {"code": "NEW", "name": "New", "customer_group": "old club"}, "customer.group_ambiguous"),
    ("pricing.price_item.add", {"price_list": "summer", "product": "SH-1", "price": 1500}, "pricing.ambiguous_price_list"),
    ("pricing.price_item.add", {"price_list": "hot", "product": "sham", "price": 1500}, "inventory.product_ambiguous"),
    ("pricing.price_item.add", {"price_list": "hot", "service": "cut", "price": 1500}, "service.service_ambiguous"),
    ("pricing.price_item.remove", {"price_list": "summer", "product": "SH-1"}, "pricing.ambiguous_price_list"),
    ("pricing.price_item.remove", {"price_list": "hot", "product": "sham"}, "inventory.product_ambiguous"),
    ("pricing.rule.activate", {"rule": "summer"}, "pricing.ambiguous_rule"),
    ("pricing.rule.deactivate", {"rule": "summer"}, "pricing.ambiguous_rule"),
    ("pricing.rule.delete", {"rule": "summer"}, "pricing.ambiguous_rule"),
    ("pricing.rule.update", {"rule": "summer", "priority": 5}, "pricing.ambiguous_rule"),
    ("pricing.rule.create", {**A_RULE, "applies_to": "category", "category": "hair"}, "inventory.category_ambiguous"),
    ("pricing.rule.create", {**A_RULE, "applies_to": "product", "product": "sham"}, "inventory.product_ambiguous"),
    ("pricing.rule.create", {**A_RULE, "applies_to": "service", "service": "cut"}, "service.service_ambiguous"),
    ("pricing.rule.create", {**A_RULE, "customer_group": "old club"}, "customer.group_ambiguous"),
    ("pricing.rule.update", {"rule": "happy", "applies_to": "category", "category": "hair"}, "inventory.category_ambiguous"),
]

#: What a person says of each write's records that none of them fits, and the refusal the model hears.
NONE = [
    ("pricing.price_list.delete", {"price_list": "Winter"}, "pricing.price_list_not_found"),
    ("pricing.price_list.update", {"price_list": "hot", "customer_group": "Retail"}, "customer.group_unavailable"),
    ("pricing.price_list.create", {"code": "NEW", "name": "New", "customer_group": "Retail"}, "customer.group_unavailable"),
    ("pricing.price_item.add", {"price_list": "Winter", "product": "SH-1", "price": 1500}, "pricing.price_list_not_found"),
    ("pricing.price_item.add", {"price_list": "hot", "product": "Conditioner", "price": 1500}, "not_found"),
    ("pricing.price_item.add", {"price_list": "hot", "service": "Manicure", "price": 1500}, "service.service_not_found"),
    ("pricing.price_item.remove", {"price_list": "hot", "product": "SH-1", "min_quantity": "5"}, "pricing.price_item_not_found"),
    ("pricing.rule.delete", {"rule": "Winter"}, "pricing.rule_not_found"),
    ("pricing.rule.create", {**A_RULE, "applies_to": "category", "category": "Nails"}, "not_found"),
    ("pricing.rule.update", {"rule": "happy", "applies_to": "service", "service": "Manicure"}, "service.service_not_found"),
]


def shown(write: str, arguments: dict, language: str) -> dict:
    card = assistant.cards.card(get(write), arguments, language, ctx_for(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


def test_what_is_said_by_words_is_shown_as_what_the_write_finds(shop):
    """«hot» is «Hotels», «sham» is «Shampoo», «care» is «Hair care»: in Spanish and in English, never the words said."""
    for write, arguments, expected in found_cases(shop):
        for language in ("es", "en"):
            said = shown(write, arguments, language)
            assert {name: said.get(name) for name in expected} == expected, (write, arguments, language)


def test_a_price_removed_from_a_quantity_is_read_with_that_quantity():
    """«Wholesale» prices the shampoo only from 10: the card of removing that price names its list and its product,
    read with the quantity said, as the removal finds it."""
    make_item(make_list("MAYOR", "Wholesale"), make_product("Shampoo", "SH-1"), price=1000, min_quantity="10")
    said = shown("pricing.price_item.remove", {"price_list": "whole", "product": "sham", "min_quantity": "10"}, "es")
    assert (said["price_list"], said["product"]) == ("Wholesale", "Shampoo")


@pytest.mark.parametrize(("write", "arguments", "code"), SEVERAL, ids=[f"{w}-{c}" for w, _, c in SEVERAL])
def test_words_several_records_fit_draw_no_card_and_the_model_hears_it(shop, write, arguments, code):
    make_list("SUM-A", "Summer prices")
    make_list("SUM-B", "Summer deals")
    make_product("Shampoo dry", "SH-2")
    make_service("Beard cut")
    make_category("Hair colour")
    make_group("Old club", is_active=False)
    make_group("old club", is_active=False)
    make_rule("SUM-A", name="Summer deal")
    make_rule("SUM-B", name="Summer night")
    plan = turn_as(ctx_for(language="es"), call(write, arguments))
    no_card_but_the_model_hears(plan, code)


@pytest.mark.parametrize(("write", "arguments", "code"), NONE, ids=[f"{w}-{c}" for w, _, c in NONE])
def test_words_no_record_fits_draw_no_card(shop, write, arguments, code):
    plan = turn_as(ctx_for(language="es"), call(write, arguments))
    no_card_but_the_model_hears(plan, code)


def test_whoever_may_not_see_services_gets_no_card_that_names_a_service(shop):
    """The price would be refused only after the yes (the write reads the service through Services as the person): no
    card names a service, and the turn says it was refused for the permission."""
    prices_only = ctx_for(language="es", permissions={"base.view_home", "pricing.view", "pricing.manage"})
    plan = turn_as(prices_only, call("pricing.price_item.add", {"price_list": "hot", "service": "cut", "price": 1500}))
    assert (plan["confirm"], plan["pending"]) == (None, [])
    assert [(row["outcome"], row["code"]) for row in plan["executed"]] == [("refused", "permission_denied")]


def test_with_no_service_said_a_price_of_a_product_has_its_card_for_whoever_may_not_see_services(shop):
    """Positive control of the service's check: none said, nothing to find, and the card is drawn."""
    prices_only = ctx_for(language="es", permissions={"base.view_home", "pricing.view", "pricing.manage"})
    plan = turn_as(prices_only, call("pricing.price_item.add", {"price_list": "hot", "product": "sham", "price": 1500}))
    assert plan["confirm"]["operation"] == "pricing.price_item.add"


def test_the_yes_deletes_nothing_when_another_rule_fits_the_words_better_before_it():
    """«summer» showed «Summer deal»; before the yes somebody makes a rule coded «SUMMER» (the code wins over a name that
    holds it): the yes deletes neither, and the card it shows now names the new one."""
    first = make_rule("SUM-A", name="Summer deal")
    made = []
    done = yes_to_its_card(
        ctx_for(language="es"), "pricing.rule.delete", {"rule": "summer"},
        meanwhile=lambda: made.append(make_rule("SUMMER", name="Sunny")),
    )
    assert done["executed"] == []
    assert [(field["name"], field["value"]) for field in done["confirm"]["fields"]] == [("rule", "Sunny")]
    assert DiscountRule.objects.filter(pk__in=[first.pk, made[0].pk]).count() == 2


def test_the_yes_deletes_the_rule_its_card_showed():
    """Positive control: nothing changed between the card and the yes."""
    rule = make_rule("SUM-A", name="Summer deal")
    done = yes_to_its_card(ctx_for(language="es"), "pricing.rule.delete", {"rule": "summer"})
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert not DiscountRule.objects.filter(pk=rule.pk).exists()
