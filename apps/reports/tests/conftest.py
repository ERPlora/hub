"""Fixtures of the Reports tests: every test with the database runs inside business A's own database (``hub_a``), as
production does, and every test calculates against the double of AgentCore (``agentcore``), never AWS."""

import pytest

from apps.reports import interpreter
from apps.reports.tests.doubles import FakeAgentCore
from base.tenancy.tests.business import HUB_DB, in_business_a

__all__ = ["HUB_DB", "in_business_a"]


@pytest.fixture(autouse=True)
def agentcore(tmp_path, monkeypatch, settings) -> FakeAgentCore:
    """The double every calculation of the test opens its session on, with the environment's interpreter set."""
    fake = FakeAgentCore(tmp_path / "agentcore")
    monkeypatch.setattr(interpreter, "agentcore_client", lambda: fake)
    settings.REPORTS_CODE_INTERPRETER_ID = fake.interpreter_id
    return fake
