"""What the agent does inside a chain is recorded in the outbox as done by what started it (``base.caused_by``)."""

import pytest
from live.context import OperationContext
from live.models import OutboxEvent
from live.operations import Operation
from live.outbox import record_event
from ninja import Schema

from base.actors import AGENT
from base.caused_by import caused_by
from base.tenancy.tests.business import HUB_DB, A, in_business_a

__all__ = ["in_business_a"]

RUN = "flow_run:0199f6a0-6b1f-7c3e-9a51-3f1b2c4d5e6f"


def recorded_by(actor: str) -> str:
    """Who the outbox says recorded an event of a command run as ``actor``."""

    def fn(ctx, data):
        return {"id": str(record_event(ctx, "base.probe.ran").pk)}

    class Made(Schema):
        id: str

    command = Operation(
        name="base.probe.run", kind="command", permission=None, input=Schema, output=Made, expose_api=False, ai=None, fn=fn
    )
    made = command(OperationContext(scope=A, actor=actor, permissions=frozenset()), Schema())
    return OutboxEvent.objects.get(pk=made.id).actor


@HUB_DB
def test_the_event_of_the_agent_says_what_started_it():
    with caused_by(RUN):
        assert recorded_by(AGENT) == RUN


@HUB_DB
@pytest.mark.parametrize("actor", ["ana", "system"])
def test_what_anyone_else_does_meanwhile_keeps_who_did_it(actor):
    with caused_by(RUN):
        assert recorded_by(actor) == actor


@HUB_DB
def test_without_a_cause_the_event_is_the_agent_s():
    with caused_by(RUN):
        pass
    with caused_by(""):
        assert recorded_by(AGENT) == AGENT
