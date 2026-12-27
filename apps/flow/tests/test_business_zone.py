"""Automations on the clock of the business, not the deployment's (hub#687; FLOW-F28, F29, F31 and its schedules)."""

import datetime as dt

import pytest
from django.utils import translation

from apps.flow.models import Flow, FlowRun, Question
from apps.flow.queries.flows import flow_row

from .conftest import HUB_DB, make_flow, run

pytestmark = HUB_DB

CANARY = "Atlantic/Canary"


@pytest.fixture
def in_canary(monkeypatch, in_business_a):
    """Business A on the Canary Islands' clock, an hour behind the deployment's."""
    monkeypatch.setattr(in_business_a, "timezone", CANARY)


def test_a_question_says_an_instant_at_the_businesss_hour(in_canary):
    steps = [{"id": "s1", "kind": "ask", "title": "Visit {{input.at}}?"}]
    flow = make_flow(trigger_kind=Flow.Trigger.MANUAL, steps=steps, language="es")
    ran = run("flow.flow.run", {"id": str(flow.id), "input": {"at": "2026-11-02T10:00:00+01:00"}})
    assert ran.status == FlowRun.Status.ASKING, ran
    assert Question.objects.get(run_id=ran.id).title == "Visit 2 nov 2026, 9:00?"


def test_a_trigger_that_runs_once_says_its_moment_at_the_businesss_hour(in_canary):
    """What its row says under its name and its downloaded file writes: 9:00 in the Canaries, never 10:00 in Madrid."""
    once = make_flow(trigger_kind=Flow.Trigger.AT, trigger_event="", run_at=dt.datetime(2026, 11, 2, 9, 0, tzinfo=dt.UTC))
    with translation.override("es"):
        assert flow_row(once)["trigger_label"] == "Una vez, el 2 nov 2026, 9:00"


def test_a_schedule_fires_at_its_time_on_the_businesss_clock(clock, in_canary):
    clock(dt.datetime(2026, 11, 2, 12, 0, tzinfo=dt.UTC))
    daily = run("flow.flow.create", {"trigger": {"kind": "schedule", "every": "day", "time": "09:00"}})
    daily = run("flow.flow.set_enabled", {"id": str(daily.id), "enabled": True})
    assert daily.next_fire_at == dt.datetime(2026, 11, 3, 9, 0, tzinfo=dt.UTC)
