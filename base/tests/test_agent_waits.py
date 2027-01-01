"""The turns of the agent that wait in a business (``base.agent_waits``): asked to every app on that gives it turns, and
handed out by each one's own operation."""

import datetime as dt
from types import SimpleNamespace

import pytest
from live.context import Scope

from base import agent_waits

NOW = dt.datetime(2026, 11, 1, 10, 0, tzinfo=dt.UTC)
SCOPE = Scope("host", "a")


@pytest.fixture
def apps(monkeypatch):
    """Three apps with a turn waiting for as many minutes as they say; and the operations run."""
    ran = []

    def operation(name):
        def resume(ctx, data):
            ran.append((name, ctx.scope))
            if name == "chat.resume":
                raise RuntimeError("its table is locked")

        resume.input = SimpleNamespace
        return resume

    def app(label, minutes):
        since = None if minutes is None else NOW - dt.timedelta(minutes=minutes)
        return SimpleNamespace(label=label, agent_waiting_since=lambda: since, agent_waiting_resume=f"{label}.resume")

    configs = [app("chat", 2), app("whatsapp_inbox", 5), app("flow", None), SimpleNamespace(label="task")]
    monkeypatch.setattr(agent_waits, "all_live_app_configs", lambda: configs)
    monkeypatch.setattr(agent_waits, "get", operation)
    return ran


@pytest.mark.parametrize(
    ("on", "minutes"), [({"chat", "whatsapp_inbox", "flow", "task"}, 5), ({"chat", "flow"}, 2), ({"flow", "task"}, None)]
)
def test_the_oldest_of_the_apps_on(apps, on, minutes):
    assert agent_waits.since(on) == (None if minutes is None else NOW - dt.timedelta(minutes=minutes))


def test_one_that_fails_does_not_stop_the_others(apps, caplog):
    agent_waits.hand_out(SCOPE, {"chat", "whatsapp_inbox", "task"})
    assert apps == [("chat.resume", SCOPE), ("whatsapp_inbox.resume", SCOPE)]
    assert "chat" in caplog.text
