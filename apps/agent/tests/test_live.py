"""Live queries of the agent and the events that re-run them."""

from live.live_registry import live_registry

from base.events import APP_EVENTS, HUB_STATE_APPLIED


def test_the_registry_is_valid():
    assert live_registry.check() == []


def test_each_query_and_its_events():
    queries = {name: set(on) for name, on in live_registry.subscribable.items() if name.startswith("agent.")}
    assert queries == {
        "agent.assignment.list": {"agent.assignment.assigned", "agent.assignment.unassigned", HUB_STATE_APPLIED, *APP_EVENTS},
        "agent.plan.get": {HUB_STATE_APPLIED},
        "agent.settings.get": {"agent.settings.updated"},
    }
