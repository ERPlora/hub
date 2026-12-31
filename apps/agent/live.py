"""Live queries of the agent and the events that re-run them after the COMMIT."""

from live.live_registry import live

from apps.agent.events import ASSIGNED, UNASSIGNED
from base.events import APP_EVENTS, HUB_STATE_APPLIED

live("agent.assignment.list", on=[ASSIGNED, UNASSIGNED, HUB_STATE_APPLIED, *APP_EVENTS])
live("agent.plan.get", on=[HUB_STATE_APPLIED])
