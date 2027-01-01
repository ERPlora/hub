"""The agent's own events."""

from apps.agent import events


def test_its_events():
    assert events.ALL == ["agent.assignment.assigned", "agent.assignment.unassigned", "agent.settings.updated"]
