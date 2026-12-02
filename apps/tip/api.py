"""Ninja routes of the tips app: each route calls exactly one operation and holds no logic. The tip travels in the input
(query string on GET, body on POST), never in the path. The reactions to Sales' events have no route."""

from live.ninja import bind, run_operation
from ninja import Query, Router

from apps.tip import queries
from apps.tip.queries import payouts as payout_reads
from apps.tip.queries import policy, pools as pool_reads
from apps.tip.schemas import (
    ReportIn,
    SettingsPatchIn,
    SuggestionIn,
    TipAddIn,
    TipListIn,
    TipPatchIn,
    TipRefIn,
    TipVoidIn,
)
from apps.tip.schemas.split import DeclarationIn, PreviewIn, RuleIn, RulePatchIn, RuleRefIn
from apps.tip.schemas.pools import PayoutIn, PendingIn, PoolDayIn
from apps.tip.services import declarations, payouts, pools, rules, settings, tips

router = Router(tags=["tip"])


@bind(router, "tip.settings.get", "/tip/settings")
async def settings_get(request):
    return await run_operation(request, queries.get_settings)


@bind(router, "tip.settings.update", "/tip/settings")
async def settings_update(request, data: SettingsPatchIn):
    return await run_operation(request, settings.update_settings, data)


@bind(router, "tip.suggestion.get", "/tip/suggestions")
async def suggestion_get(request, params: Query[SuggestionIn]):
    return await run_operation(request, queries.get_suggestions, params)


@bind(router, "tip.tip.list", "/tip/tips")
async def tip_list(request, params: Query[TipListIn]):
    return await run_operation(request, queries.list_tips, params)


@bind(router, "tip.tip.get", "/tip/tips/detail")
async def tip_get(request, params: Query[TipRefIn]):
    return await run_operation(request, queries.get_tip, params)


@bind(router, "tip.tip.add", "/tip/tips", status=201)
async def tip_add(request, data: TipAddIn):
    return await run_operation(request, tips.add_tip, data)


@bind(router, "tip.tip.update", "/tip/tips/update")
async def tip_update(request, data: TipPatchIn):
    return await run_operation(request, tips.update_tip, data)


@bind(router, "tip.tip.void", "/tip/tips/void")
async def tip_void(request, data: TipVoidIn):
    return await run_operation(request, tips.void_tip, data)


@bind(router, "tip.report.get", "/tip/report")
async def report_get(request, params: Query[ReportIn]):
    return await run_operation(request, queries.get_report, params)


@bind(router, "tip.report.mine", "/tip/report/mine")
async def report_mine(request):
    return await run_operation(request, queries.my_tips)


@bind(router, "tip.declaration.add", "/tip/declarations", status=201)
async def declaration_add(request, data: DeclarationIn):
    return await run_operation(request, declarations.add_declaration, data)


@bind(router, "tip.policy.get", "/tip/policy")
async def policy_get(request):
    return await run_operation(request, policy.get_policy)


@bind(router, "tip.policy.preview", "/tip/policy/preview")
async def policy_preview(request, params: Query[PreviewIn]):
    return await run_operation(request, policy.preview, params)


@bind(router, "tip.rule.get", "/tip/rules/detail")
async def rule_get(request, params: Query[RuleRefIn]):
    return await run_operation(request, policy.get_rule, params)


@bind(router, "tip.rule.create", "/tip/rules", status=201)
async def rule_create(request, data: RuleIn):
    return await run_operation(request, rules.create_rule, data)


@bind(router, "tip.rule.update", "/tip/rules/update")
async def rule_update(request, data: RulePatchIn):
    return await run_operation(request, rules.update_rule, data)


@bind(router, "tip.rule.delete", "/tip/rules/delete")
async def rule_delete(request, data: RuleRefIn):
    return await run_operation(request, rules.delete_rule, data)


@bind(router, "tip.pool.get", "/tip/pool")
async def pool_get(request, params: Query[PoolDayIn]):
    return await run_operation(request, pool_reads.get_pool, params)


@bind(router, "tip.pool.settle", "/tip/pool/settle")
async def pool_settle(request, data: PoolDayIn):
    return await run_operation(request, pools.settle, data)


@bind(router, "tip.pool.reopen", "/tip/pool/reopen")
async def pool_reopen(request, data: PoolDayIn):
    return await run_operation(request, pools.reopen, data)


@bind(router, "tip.payout.pending", "/tip/payouts/pending")
async def payout_pending(request, params: Query[PendingIn]):
    return await run_operation(request, payout_reads.get_pending, params)


@bind(router, "tip.payout.add", "/tip/payouts", status=201)
async def payout_add(request, data: PayoutIn):
    return await run_operation(request, payouts.add_payout, data)
