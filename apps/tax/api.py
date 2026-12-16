"""Ninja routes of the tax app: each route calls exactly one operation and holds no logic.

No path parameters (as ``apps.demo``): a rule's ``id`` travels in the input, because a route takes one
parameter, the operation's input.
"""

from live.ninja import bind, run_operation
from ninja import Query, Router

from apps.tax import queries, services
from apps.tax.schemas.aliases import AliasIn, AliasListIn, AliasResolveIn
from apps.tax.schemas.calculation import CalculateIn
from apps.tax.schemas.categories import CategoryGetIn, CategoryIn, CategoryListIn, CategoryRefIn, CategoryRenameIn
from apps.tax.schemas.rules import (
    RuleBulkIn,
    RuleCountriesIn,
    RuleEndIn,
    RuleIn,
    RuleListIn,
    RuleParentIn,
    RuleRefIn,
    RuleStatusIn,
)
from apps.tax.schemas.settings import TaxSettingsIn

router = Router(tags=["tax"])


# Categories


@bind(router, "tax.category.list", "/tax/categories")
async def category_list(request, params: Query[CategoryListIn]):
    return await run_operation(request, queries.categories.list_categories, params)


@bind(router, "tax.category.get", "/tax/categories/detail")
async def category_get(request, params: Query[CategoryGetIn]):
    return await run_operation(request, queries.categories.get_category, params)


@bind(router, "tax.category.create", "/tax/categories", status=201)
async def category_create(request, data: CategoryIn):
    return await run_operation(request, services.categories.create_category, data)


@bind(router, "tax.category.rename", "/tax/categories/rename")
async def category_rename(request, data: CategoryRenameIn):
    return await run_operation(request, services.categories.rename_category, data)


@bind(router, "tax.category.deactivate", "/tax/categories/deactivate")
async def category_deactivate(request, data: CategoryRefIn):
    return await run_operation(request, services.categories.deactivate_category, data)


@bind(router, "tax.category.activate", "/tax/categories/activate")
async def category_activate(request, data: CategoryRefIn):
    return await run_operation(request, services.categories.activate_category, data)


# Rules


@bind(router, "tax.rule.list", "/tax/rules")
async def rule_list(request, params: Query[RuleListIn]):
    return await run_operation(request, queries.rules.list_rules, params)


@bind(router, "tax.rule.status", "/tax/rules/status")
async def rule_status(request, params: Query[RuleStatusIn]):
    return await run_operation(request, queries.rules.rule_status, params)


@bind(router, "tax.rule.parent_candidates", "/tax/rules/parent_candidates")
async def rule_parent_candidates(request, params: Query[RuleParentIn]):
    return await run_operation(request, queries.rules.list_parent_candidates, params)


@bind(router, "tax.rule.countries", "/tax/rules/countries")
async def rule_countries(request, params: Query[RuleCountriesIn]):
    return await run_operation(request, queries.rules.rule_countries, params)


@bind(router, "tax.rule.create", "/tax/rules", status=201)
async def rule_create(request, data: RuleIn):
    return await run_operation(request, services.rules.create_rule, data)


@bind(router, "tax.rule.bulk_create", "/tax/rules/bulk_create", status=201)
async def rule_bulk_create(request, data: RuleBulkIn):
    return await run_operation(request, services.rules.bulk_create_rules, data)


@bind(router, "tax.rule.end", "/tax/rules/end")
async def rule_end(request, data: RuleEndIn):
    return await run_operation(request, services.rule_lifecycle.end_rule, data)


@bind(router, "tax.rule.deactivate", "/tax/rules/deactivate")
async def rule_deactivate(request, data: RuleRefIn):
    return await run_operation(request, services.rule_lifecycle.deactivate_rule, data)


@bind(router, "tax.rule.activate", "/tax/rules/activate")
async def rule_activate(request, data: RuleRefIn):
    return await run_operation(request, services.rule_lifecycle.activate_rule, data)


# Aliases


@bind(router, "tax.alias.list", "/tax/aliases")
async def alias_list(request, params: Query[AliasListIn]):
    return await run_operation(request, queries.aliases.list_aliases, params)


@bind(router, "tax.alias.resolve", "/tax/aliases/resolve")
async def alias_resolve(request, params: Query[AliasResolveIn]):
    return await run_operation(request, queries.aliases.resolve_alias, params)


@bind(router, "tax.alias.create", "/tax/aliases", status=201)
async def alias_create(request, data: AliasIn):
    return await run_operation(request, services.aliases.create_alias, data)


# The calculation


@bind(router, "tax.rate.calculate", "/tax/rates/calculate")
async def rate_calculate(request, params: Query[CalculateIn]):
    return await run_operation(request, queries.calculation.calculate, params)


# The business's tax settings (TAX-F11)


@bind(router, "tax.settings.get", "/tax/settings")
async def settings_get(request):
    return await run_operation(request, queries.settings.get_settings)


@bind(router, "tax.settings.update", "/tax/settings")
async def settings_update(request, data: TaxSettingsIn):
    return await run_operation(request, services.settings.update_settings, data)
