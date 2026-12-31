"""Read operations of the agent: where it may work, what it never does and whether the plan includes it."""

from typing import Any

from django.utils import translation
from live.context import OperationContext
from live.operations import AI, operation

from apps.agent import prohibited
from apps.agent.apps import VIEW
from apps.agent.models import Assignment
from apps.agent.schemas import (
    AgentPlanIn,
    AgentPlanOut,
    AssignmentListIn,
    AssignmentListOut,
    ProhibitionListIn,
    ProhibitionListOut,
)
from apps.agent.work import AGENT_WORK, apps_with_work
from base.agent_plan import agent_plan
from base.apps_on import active_apps


def is_assigned(app: str) -> bool:
    return Assignment.objects.filter(app=app).exists()


def assignment(ctx: OperationContext, config: Any) -> dict:
    """The app ``config`` as the agent's screen shows it, in the language of ``ctx``."""
    return _shown(ctx, config, active=active_apps(ctx.scope), assigned={config.label} if is_assigned(config.label) else set())


def _shown(ctx: OperationContext, config: Any, *, active: frozenset[str], assigned: set[str]) -> dict:
    with translation.override(ctx.language):
        return {
            "app": config.label,
            "name": str(config.verbose_name),
            "icon": config.icon,
            "work": str(getattr(config, AGENT_WORK)),
            "active": config.label in active,
            "assigned": config.label in assigned,
        }


@operation(
    "agent.assignment.list",
    kind="query",
    permission=VIEW,
    input=AssignmentListIn,
    output=AssignmentListOut,
    ai=AI(
        description=(
            "Lists the apps the business's agent (what works on its own when nobody is there: it answers WhatsApp and "
            "does steps of automations; not you, the assistant) can work in: what it does in each, whether the app is "
            "turned on and whether the agent is assigned to it."
        ),
        asks={
            "en": ("where does the agent work?", "which apps is the agent assigned to?"),
            "es": ("¿dónde trabaja el agente?", "¿a qué apps está asignado el agente?"),
        },
    ),
)
def list_assignments(ctx: OperationContext, data: AssignmentListIn) -> dict:
    assigned = set(Assignment.objects.values_list("app", flat=True))
    active = active_apps(ctx.scope)
    return {"rows": [_shown(ctx, config, active=active, assigned=assigned) for config in apps_with_work()]}


@operation(
    "agent.prohibition.list",
    kind="query",
    permission=VIEW,
    input=ProhibitionListIn,
    output=ProhibitionListOut,
    ai=AI(
        description=(
            "Lists what the business's agent never does, wherever it is assigned, each with its reason, in groups. The "
            "platform fixes the list: nobody of the business can change it. It says nothing of what you may do."
        ),
        asks={
            "en": ("what can't the agent do?", "can the agent charge a sale?"),
            "es": ("¿qué no puede hacer el agente?", "¿el agente puede cobrar?"),
        },
    ),
)
def list_prohibitions(ctx: OperationContext, data: ProhibitionListIn) -> dict:
    with translation.override(ctx.language):
        return {
            "groups": [
                {
                    "key": group.key,
                    "title": str(group.title),
                    "entries": [
                        {"title": str(entry.title), "reason": str(entry.reason), "operations": list(entry.operations)}
                        for entry in group.entries
                    ],
                }
                for group in prohibited.GROUPS
            ]
        }


@operation(
    "agent.plan.get",
    kind="query",
    permission=VIEW,
    input=AgentPlanIn,
    output=AgentPlanOut,
    ai=AI(
        description=(
            "Says whether this business has the agent and how many of its replies a month the plan includes. Without it, "
            "missing says why: the plan does not include it (a paid plan does), or the business is a demo. They are not "
            "the assistant's messages. How many were used this month is not here: say so, never make it up."
        ),
        asks={
            "en": ("does my plan include the agent?", "how many agent replies do I have a month?"),
            "es": ("¿mi plan incluye el agente?", "¿cuántas respuestas del agente tengo al mes?"),
        },
    ),
)
def get_plan(ctx: OperationContext, data: AgentPlanIn) -> dict:
    plan = agent_plan(ctx.scope)
    return {"included": plan.included, "replies_per_month": plan.replies_per_month, "missing": plan.missing}
