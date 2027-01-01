"""Ninja routes of the agent: each route calls exactly one operation and holds no logic."""

from live.ninja import bind, run_operation
from ninja import Router

from apps.agent import queries, services
from apps.agent.schemas import AssignmentRefIn, SettingsUpdateIn

router = Router(tags=["agent"])


@bind(router, "agent.assignment.list", "/agent/assignments")
async def assignment_list(request):
    return await run_operation(request, queries.list_assignments)


@bind(router, "agent.assignment.assign", "/agent/assignments")
async def assignment_assign(request, data: AssignmentRefIn):
    return await run_operation(request, services.assign, data)


@bind(router, "agent.assignment.unassign", "/agent/assignments/unassign")
async def assignment_unassign(request, data: AssignmentRefIn):
    return await run_operation(request, services.unassign, data)


@bind(router, "agent.prohibition.list", "/agent/prohibitions")
async def prohibition_list(request):
    return await run_operation(request, queries.list_prohibitions)


@bind(router, "agent.plan.get", "/agent/plan")
async def plan_get(request):
    return await run_operation(request, queries.get_plan)


@bind(router, "agent.usage.get", "/agent/usage")
async def usage_get(request):
    return await run_operation(request, queries.get_usage)


@bind(router, "agent.settings.get", "/agent/settings")
async def settings_get(request):
    return await run_operation(request, queries.get_settings)


@bind(router, "agent.settings.update", "/agent/settings")
async def settings_update(request, data: SettingsUpdateIn):
    return await run_operation(request, services.update_settings, data)
