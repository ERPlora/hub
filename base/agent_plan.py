"""Whether a business has the agent in its plan and how many replies a month, as the last photo of erplora.com says
(``plan.agent_replies_per_month``). How many of them are left is erplora.com's to count."""

from dataclasses import dataclass
from typing import Any, Literal

from live.context import Scope

from base import registry


@dataclass(frozen=True)
class AgentPlan:
    included: bool
    #: ``None`` when only erplora.com knows the figure: ERPlora's own business, which has no plan.
    replies_per_month: int | None
    #: Why there is no agent: the plan does not include it, or the business is a demo.
    missing: Literal["plan", "demo"] | None = None


def agent_plan(scope: Scope) -> AgentPlan:
    hub = registry.hub_by_slug(scope.key)
    if hub is not None and hub.is_demo:
        return AgentPlan(included=False, replies_per_month=0, missing="demo")
    if hub is not None and hub.is_platform:
        return AgentPlan(included=True, replies_per_month=None)
    replies = _monthly_replies(hub.state if hub is not None else None)
    return AgentPlan(included=replies > 0, replies_per_month=replies, missing=None if replies > 0 else "plan")


def _monthly_replies(photo: Any) -> int:
    plan = photo.get("plan") if isinstance(photo, dict) else None
    replies = plan.get("agent_replies_per_month") if isinstance(plan, dict) else None
    return replies if isinstance(replies, int) and not isinstance(replies, bool) and replies > 0 else 0
