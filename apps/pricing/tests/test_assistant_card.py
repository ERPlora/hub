"""The assistant's card of a discount rule by quantity tiers says each tier as the Rules table paints it, from how many
and how much off («10+: 5 %»), never «Tiers: 2 items» nor two bare figures."""

import pytest
from live.operations import get

from base import assistant

from .conftest import HUB_DB, ctx_for, make_rule

pytestmark = HUB_DB

#: «From 10 on, 5 % off; from 20.5 on, 7.5 % off»: a whole quantity and one of a product sold by weight.
TIERS = [{"min_quantity": "10", "percent": "5"}, {"min_quantity": "20.5", "percent": "7.5"}]

#: As the Rules table paints the value of that rule, in each language.
TIERS_SAID = {"es": ["10+: 5\xa0%", "20,5+: 7,5\xa0%"], "en": ["10+: 5%", "20.5+: 7.5%"]}


def tiers_field(write: str, arguments: dict, language: str) -> dict:
    fields = assistant.cards.card(get(write), arguments, language, ctx_for(language=language))["fields"]
    (said,) = [field for field in fields if field["name"] == "tiers"]
    return said


@pytest.mark.parametrize("language", ["es", "en"])
def test_a_new_rule_says_each_tier_as_the_rules_table_paints_it(language):
    arguments = {"code": "VOL", "name": "Volume", "rule_type": "tiered", "tiers": TIERS}
    said = tiers_field("pricing.rule.create", arguments, language)
    assert (said["value"], said.get("named")) == (TIERS_SAID[language], True)


@pytest.mark.parametrize("language", ["es", "en"])
def test_changing_the_tiers_of_a_rule_says_each_new_tier(language):
    make_rule("VOL", rule_type="tiered", tiers=[{"min_quantity": "5", "percent": "2"}])
    said = tiers_field("pricing.rule.update", {"rule": "VOL", "tiers": TIERS}, language)
    assert (said["value"], said.get("named")) == (TIERS_SAID[language], True)
