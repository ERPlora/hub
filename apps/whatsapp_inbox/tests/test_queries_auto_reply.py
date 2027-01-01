"""Until when the open conversation says its automatic reply is paused (WHATSAPP_INBOX-F41)."""

import datetime as dt

from apps.whatsapp_inbox.tests.conftest import HUB_DB, NOW, conv, ctx_for, ready, receive, run
from base.tests.agent_turns import put_to_work

pytestmark = HUB_DB

UNTIL = NOW + dt.timedelta(hours=4)


def paused_until(ctx=None):
    return run("whatsapp_inbox.conversation.detail", {"id": str(conv().id)}, ctx).auto_reply_paused_until


def answered_from_the_phone() -> None:
    ready()
    receive("wamid.echo", direction="outbound", text="Te llamo ahora", contact_name="")


def test_it_says_until_when_to_whoever_reads_the_inbox():
    answered_from_the_phone()
    assert paused_until(ctx_for("hub_employee")) == UNTIL


def test_a_business_that_answers_by_hand_has_no_pause_to_tell():
    answered_from_the_phone()
    run("whatsapp_inbox.settings.update", {"auto_reply": False}, ctx_for("hub_owner"))
    assert paused_until() is None


def test_a_business_without_the_agent_has_no_pause_to_tell(in_business_a):
    answered_from_the_phone()
    put_to_work(in_business_a, replies=0)
    assert paused_until() is None


def test_it_says_nothing_before_the_team_answers_nor_once_the_pause_is_over(fixed_clock, monkeypatch):
    ready()
    assert paused_until() is None
    receive("wamid.echo", direction="outbound", text="Te llamo ahora", contact_name="")
    monkeypatch.setattr(fixed_clock, "now", lambda: UNTIL)
    assert paused_until() is None
