"""The tax app's event vocabulary: ``tax.<entity>.<fact in the past tense>``."""

import re

from live.operations import NAME_RE

from apps.tax import events

PAST_FACT = re.compile(r"^tax\.(category|rule|alias|settings)\.[a-z_]+ed$")


def declared():
    return {name: value for name, value in vars(events).items() if name.isupper() and isinstance(value, str)}


def test_the_ten_events():
    assert declared() == {
        "CATEGORY_CREATED": "tax.category.created",
        "CATEGORY_RENAMED": "tax.category.renamed",
        "CATEGORY_DEACTIVATED": "tax.category.deactivated",
        "CATEGORY_ACTIVATED": "tax.category.activated",
        "ALIAS_CREATED": "tax.alias.created",
        "RULE_CREATED": "tax.rule.created",
        "RULE_ENDED": "tax.rule.ended",
        "RULE_DEACTIVATED": "tax.rule.deactivated",
        "RULE_ACTIVATED": "tax.rule.activated",
        "SETTINGS_UPDATED": "tax.settings.updated",
    }


def test_every_event_is_app_entity_fact_in_the_past():
    for value in declared().values():
        assert NAME_RE.match(value), value
        assert PAST_FACT.match(value), value


def test_all_lists_every_event_once():
    assert events.ALL == list(declared().values())


def test_the_rule_events_are_grouped():
    # Every one of them changes which rate applies: the lists of rules and categories re-run. The business's
    # region does too (TAX-F11): the till re-prices with it.
    assert events.RULE_EVENTS == [
        events.RULE_CREATED,
        events.RULE_ENDED,
        events.RULE_DEACTIVATED,
        events.RULE_ACTIVATED,
        events.SETTINGS_UPDATED,
    ]


def test_the_category_events_are_grouped():
    # Every one of them changes a category's row: its name, or whether it is offered to choose.
    assert events.CATEGORY_EVENTS == [
        events.CATEGORY_CREATED,
        events.CATEGORY_RENAMED,
        events.CATEGORY_DEACTIVATED,
        events.CATEGORY_ACTIVATED,
    ]


def test_the_switch_of_a_category_is_grouped():
    # Both decide whether what carries the category can be sold at it (TAX-F21): what shows that follows them.
    assert events.CATEGORY_SWITCHED == [events.CATEGORY_DEACTIVATED, events.CATEGORY_ACTIVATED]
