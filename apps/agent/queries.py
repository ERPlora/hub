"""Read operations of the agent: where it may work, what it never does, whether the plan includes it and what it used."""

from typing import Any

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import OperationError
from live.operations import AI, operation

from apps.agent import gateway, prohibited
from apps.agent.apps import VIEW
from apps.agent.models import Assignment, Settings
from apps.agent.schemas import (
    AgentPlanIn,
    AgentPlanOut,
    AgentUsageIn,
    AgentUsageOut,
    AssignmentListIn,
    AssignmentListOut,
    ProhibitionListIn,
    ProhibitionListOut,
    SettingsGetIn,
    SettingsOut,
)
from apps.agent.work import AGENT_WORK, apps_with_work
from base import outbound
from base.agent_plan import agent_plan
from base.apps_on import active_apps

USAGE_UNREAD = _("The agent's replies of this month could not be read now.")


#: What erplora.com takes of the month's replies for one of each level.
REPLIES = {Settings.Level.NORMAL: 1, Settings.Level.DEEP: 2}


def level() -> Settings.Level:
    """How much the agent thinks each reply: as the business chose, normal until it does."""
    return Settings.Level(Settings.objects.values_list("level", flat=True).first() or Settings.Level.NORMAL)


def is_assigned(app: str) -> bool:
    return app in _assigned()


def _assigned() -> set[str]:
    """The apps that give the agent work, on or off, but those the business removed it from."""
    removed = Assignment.objects.filter(assigned=False).values_list("app", flat=True)
    return {config.label for config in apps_with_work()} - set(removed)


def assignment(ctx: OperationContext, config: Any) -> dict:
    """The app ``config`` as the agent's screen shows it, in the language of ``ctx``."""
    return _shown(ctx, config, active=active_apps(ctx.scope), assigned=_assigned())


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
            "Lists where the business's agent (what works on its own when nobody is there: it answers WhatsApp and does "
            "steps of automations; not you, the assistant) can work: what it does in each place, whether it is turned "
            "on and whether the agent is assigned to it."
        ),
        asks={
            "en": ("where does the agent work?", "what is the agent assigned to?"),
            "es": ("¿dónde trabaja el agente?", "¿a qué está asignado el agente?"),
        },
    ),
)
def list_assignments(ctx: OperationContext, data: AssignmentListIn) -> dict:
    assigned = _assigned()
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
            "en": ("what can't the agent do?", "what does the agent never do?"),
            "es": ("¿qué no puede hacer el agente?", "¿qué es lo que el agente no hace nunca?"),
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
                    "entries": [{"title": str(entry.title), "reason": str(entry.reason)} for entry in group.entries],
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
            "Says whether this business has the agent and how many replies a month the plan gives it; without "
            "it, the reason: the plan comes without it (a paid plan has it), or the business is a demo. They are not "
            "the assistant's messages. How many were already used: agent.usage.get."
        ),
        asks={
            "en": ("do I have the agent in my plan?", "how many replies does the agent have in my plan?"),
            "es": ("¿tengo el agente en mi plan?", "¿cuántas respuestas tiene el agente en mi plan?"),
        },
    ),
)
def get_plan(ctx: OperationContext, data: AgentPlanIn) -> dict:
    plan = agent_plan(ctx.scope)
    return {"included": plan.included, "replies_per_month": plan.replies_per_month, "missing": plan.missing}


@operation(
    "agent.usage.get",
    kind="query",
    permission=VIEW,
    input=AgentUsageIn,
    output=AgentUsageOut,
    ai=AI(
        description=(
            "Reads how many of the agent's replies this business used and how many it has, as erplora.com counts them. "
            "They are not the assistant's messages (base.assistant.usage)."
        ),
        asks={
            "en": ("how many replies does the agent have left?", "how much of its quota did the agent use?"),
            "es": ("¿cuántas respuestas le quedan al agente?", "¿cuánto ha gastado el agente de su cupo?"),
        },
    ),
    database=False,  # It waits on erplora.com: no transaction holds the business's connection meanwhile.
)
def get_usage(ctx: OperationContext, data: AgentUsageIn) -> dict:
    """The agent's replies of this month: used, of how many, and when they come back. What cannot be read is an error,
    never a number made up."""
    try:
        month = gateway.usage(ctx.scope.key)
        used, limit = int(month["used"]), int(month["limit"])
        spent = used + REPLIES[outbound.apart(level)] > limit
        return {"used": used, "limit": limit, "resets_at": month.get("resets_at"), "spent": spent}
    except (gateway.Failed, KeyError, TypeError, ValueError):
        with translation.override(ctx.language):
            message = str(USAGE_UNREAD)
        raise OperationError(message, code="agent.usage_unavailable", status=503) from None


@operation(
    "agent.settings.get",
    kind="query",
    permission=VIEW,
    input=SettingsGetIn,
    output=SettingsOut,
    ai=AI(
        description=(
            "Says how much the business's agent (what works on its own when nobody is there; not you, the assistant) thinks "
            "each reply: normal, or deep, whose replies count as two of the month's."
        ),
        asks={
            "en": ("how much does the agent think?", "is the agent on normal or deep?"),
            "es": ("¿cuánto piensa el agente?", "¿el agente está en normal o en profundo?"),
        },
    ),
)
def get_settings(ctx: OperationContext, data: SettingsGetIn) -> dict:
    return {"level": level()}
