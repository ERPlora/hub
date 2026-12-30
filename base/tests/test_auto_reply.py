"""The automatic reply of a shared inbox keeps quiet in a conversation while a person of the team has it."""

import datetime as dt

import pytest
from django.contrib.auth import get_user_model
from live.context import OperationContext, system_context

from apps.whatsapp_inbox.models.conversations import Conversation as Row
from base.assistant import on_behalf
from base.services import auto_reply
from base.tenancy.tests.business import A

NOW = dt.datetime(2026, 10, 15, 10, 0, tzinfo=dt.UTC)
HOUR = dt.timedelta(hours=1)


def paused_for(row: Row, hours: float) -> bool:
    return row.auto_reply_paused(NOW + hours * HOUR)


def person() -> OperationContext:
    return OperationContext(scope=A, actor=get_user_model()(username="luis"), permissions=frozenset())


def test_a_conversation_nobody_has_is_not_paused():
    assert not paused_for(Row(), 0)


def test_it_keeps_quiet_for_four_hours_from_the_last_thing_the_team_did():
    row = Row()
    assert auto_reply.pause(row, at=NOW) == ("auto_reply_paused_until",)
    assert paused_for(row, 0) and paused_for(row, 3.9)
    assert not paused_for(row, 4)
    auto_reply.pause(row, at=NOW + 3 * HOUR)
    assert paused_for(row, 6.9)
    assert not paused_for(row, 7)


def test_a_message_of_the_phone_that_arrives_late_never_shortens_the_pause():
    row = Row()
    auto_reply.pause(row, at=NOW)
    auto_reply.pause(row, at=NOW - 2 * HOUR)
    assert paused_for(row, 3.9)


def test_only_a_signed_in_person_pauses_it():
    row = Row()
    assert auto_reply.pause_for_person(person(), row, at=NOW) == ("auto_reply_paused_until",)
    assert paused_for(row, 1)


@pytest.mark.parametrize("actor", ["flow_run:0199e000-0000-7000-8000-000000000001", "system", None])
def test_what_an_automation_or_the_platform_does_never_pauses_it(actor):
    row = Row()
    ctx = system_context(A) if actor == "system" else OperationContext(scope=A, actor=actor, permissions=frozenset({"*"}))
    assert auto_reply.pause_for_person(ctx, row, at=NOW) == ()
    assert not paused_for(row, 0)


def test_what_the_assistant_writes_for_a_person_does_not_pause_it_and_what_the_person_writes_does():
    row = Row()
    with on_behalf.running():
        assert auto_reply.pause_for_writer(person(), row, at=NOW) == ()
    assert not paused_for(row, 0)
    auto_reply.pause_for_writer(person(), row, at=NOW)
    assert paused_for(row, 1)


def test_resuming_it_ends_the_pause_at_once():
    row = Row()
    auto_reply.pause(row, at=NOW)
    assert auto_reply.resume(row) == ("auto_reply_paused_until",)
    assert not paused_for(row, 0)
