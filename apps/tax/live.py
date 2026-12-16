"""Live queries of the tax app and the events that re-run them after the COMMIT."""

from live.live_registry import live

from apps.tax.events import ALIAS_CREATED, CATEGORY_EVENTS, CATEGORY_UPDATED, RULE_EVENTS, SETTINGS_UPDATED

# The categories show the rate in force today: every rule event, and the business's region, may change it.
live("tax.category.list", on=[*CATEGORY_EVENTS, *RULE_EVENTS])
# The rules and the aliases say their category by its name.
live("tax.rule.list", on=[*RULE_EVENTS, CATEGORY_UPDATED])
live("tax.rule.status", on=RULE_EVENTS)
# The pickers of the rules screen: the roots a component may hang from, the countries in use.
live("tax.rule.parent_candidates", on=RULE_EVENTS)
live("tax.rule.countries", on=RULE_EVENTS)
live("tax.alias.list", on=[ALIAS_CREATED, CATEGORY_UPDATED])
live("tax.settings.get", on=[SETTINGS_UPDATED])
