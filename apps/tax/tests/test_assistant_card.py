"""The assistant's card of creating several tax rules at once (``tax.rule.bulk_create``) says each rule as the Rules list
tells one from another — its category, its country (and its region) and its rate — and then what changes its meaning:
the tax, the qualification, the exemption cause and the regime by their Rules titles, and its days; never «Rules: 2
items»."""

import dataclasses

import pytest
from live.operations import get

from base import assistant

from .conftest import HUB_DB, ctx_for

pytestmark = HUB_DB

BULK = "tax.rule.bulk_create"

#: The food of a restaurant at 10 %, and the same food exempt in the Canary Islands under its own regime from 2026.
FOOD = {"country_code": "ES", "tax_category_key": "restaurant.food", "rate_pct": "10"}
EXEMPT_IN_THE_CANARIES = {
    "country_code": "ES",
    "region_code": "ES-CN",
    "tax_category_key": "restaurant.food",
    "rate_pct": "0",
    "tax_type": "igic",
    "operation_class": "exempt",
    "exempt_reason": "E1",
    "regime_key": "02",
    "valid_from": "2026-01-01",
}

SAID = {
    "es": [
        "Restauración — comida · España · 10\xa0%",
        "Restauración — comida · España (ES-CN) · 0\xa0% · IGIC (Canarias) · Exenta · Causa de exención: E1 · Régimen: 02 · "
        "Vigente desde: 1 ene 2026",
    ],
    "en": [
        "Restaurant — food · Spain · 10%",
        "Restaurant — food · Spain (ES-CN) · 0% · IGIC (Canary Islands) · Exempt · Exemption cause: E1 · Regime: 02 · "
        "Valid from: Jan 1, 2026",
    ],
}


def rules_field(rules: list[dict], language: str) -> dict:
    ctx = dataclasses.replace(ctx_for("hub_owner"), language=language)
    fields = assistant.cards.card(get(BULK), {"rules": rules}, language, ctx)["fields"]
    (said,) = [field for field in fields if field["name"] == "rules"]
    return said


@pytest.mark.parametrize("language", ["es", "en"])
def test_each_rule_is_said_as_the_rules_list_names_it_with_what_changes_its_meaning(language):
    said = rules_field([FOOD, EXEMPT_IN_THE_CANARIES], language)
    assert (said["value"], said.get("named")) == (SAID[language], True)


def test_a_category_the_business_does_not_have_is_said_as_it_was_sent():
    said = rules_field([{**FOOD, "tax_category_key": "craft beers"}], "en")
    assert said["value"] == ["craft beers · Spain · 10%"]


def test_a_rule_that_ends_says_its_last_day():
    said = rules_field([{**FOOD, "valid_from": "2026-01-01", "valid_to": "2026-12-31"}], "en")
    assert said["value"] == ["Restaurant — food · Spain · 10% · Valid from: Jan 1, 2026 · Valid to: Dec 31, 2026"]
