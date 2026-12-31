"""Which apps have work for the agent: each says so on its own config, in words the owner reads."""

from types import SimpleNamespace

from apps.agent import work


def test_today_whatsapp_and_automations_have_work_for_it():
    assert {config.label for config in work.apps_with_work()} == {"whatsapp_inbox", "flow"}


def test_an_app_that_declares_nothing_has_none(monkeypatch):
    declared = [SimpleNamespace(label="one", agent_work="Answers"), SimpleNamespace(label="two")]
    monkeypatch.setattr(work, "module_configs", lambda: declared)
    assert [config.label for config in work.apps_with_work()] == ["one"]
