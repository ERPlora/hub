"""Events of the tax app (``<app>.<entity>.<fact>``): recorded by services, cited by live.py.

The tax app reacts to no event of another app, so this module only names its own.
"""

CATEGORY_CREATED = "tax.category.created"
CATEGORY_RENAMED = "tax.category.renamed"
CATEGORY_DEACTIVATED = "tax.category.deactivated"
CATEGORY_ACTIVATED = "tax.category.activated"
ALIAS_CREATED = "tax.alias.created"
RULE_CREATED = "tax.rule.created"
RULE_ENDED = "tax.rule.ended"
RULE_DEACTIVATED = "tax.rule.deactivated"
RULE_ACTIVATED = "tax.rule.activated"
#: The business kept another region (TAX-F11): the rate of every category may change with it.
SETTINGS_UPDATED = "tax.settings.updated"

ALL = [
    CATEGORY_CREATED,
    CATEGORY_RENAMED,
    CATEGORY_DEACTIVATED,
    CATEGORY_ACTIVATED,
    ALIAS_CREATED,
    RULE_CREATED,
    RULE_ENDED,
    RULE_DEACTIVATED,
    RULE_ACTIVATED,
    SETTINGS_UPDATED,
]
#: Every event that changes a category's row: its name, or whether it is offered to choose.
CATEGORY_EVENTS = [CATEGORY_CREATED, CATEGORY_RENAMED, CATEGORY_DEACTIVATED, CATEGORY_ACTIVATED]
#: Every event that decides whether what carries a category can be sold at it (TAX-F21): what shows that follows them.
CATEGORY_SWITCHED = [CATEGORY_DEACTIVATED, CATEGORY_ACTIVATED]
#: Every event that may change which rules apply today (TAX-F17, the Home's «Your taxes»): a rule, never the region.
RULE_IN_FORCE_EVENTS = [RULE_CREATED, RULE_ENDED, RULE_DEACTIVATED, RULE_ACTIVATED]
#: Every event that changes which rate applies: a rule, or the business's region.
RULE_EVENTS = [*RULE_IN_FORCE_EVENTS, SETTINGS_UPDATED]
