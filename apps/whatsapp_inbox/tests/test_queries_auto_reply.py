"""Until when the open conversation says its automatic reply is paused (WHATSAPP_INBOX-F41)."""

import datetime as dt

import pytest

from apps.whatsapp_inbox.tests.conftest import HUB_DB, NOW, conv, ctx_for, ready, receive, run

pytestmark = HUB_DB

TABLE_REF = "whatsapp_inbox/reservation_from_whatsapp"
BOOKING_REF = "whatsapp_inbox/appointment_from_whatsapp"
UNTIL = NOW + dt.timedelta(hours=4)


def paused_until(ctx=None):
    return run("whatsapp_inbox.conversation.detail", {"id": str(conv().id)}, ctx).auto_reply_paused_until


def answered_from_the_phone() -> None:
    ready()
    receive("wamid.echo", direction="outbound", text="Te llamo ahora", contact_name="")


@pytest.mark.parametrize("ref", [TABLE_REF, BOOKING_REF])
def test_it_says_until_when_to_whoever_reads_the_inbox(ref):
    run("flow.recipe.enable", {"recipe": ref}, ctx_for("hub_owner"))
    answered_from_the_phone()
    assert paused_until(ctx_for("hub_employee")) == UNTIL


def test_with_no_automatic_reply_on_there_is_no_pause_to_tell():
    answered_from_the_phone()
    assert paused_until() is None
    run("flow.recipe.enable", {"recipe": TABLE_REF}, ctx_for("hub_owner"))
    run("flow.recipe.disable", {"recipe": TABLE_REF}, ctx_for("hub_owner"))
    assert paused_until() is None


def test_it_says_nothing_before_the_team_answers_nor_once_the_pause_is_over(fixed_clock, monkeypatch):
    run("flow.recipe.enable", {"recipe": TABLE_REF}, ctx_for("hub_owner"))
    ready()
    assert paused_until() is None
    receive("wamid.echo", direction="outbound", text="Te llamo ahora", contact_name="")
    monkeypatch.setattr(fixed_clock, "now", lambda: UNTIL)
    assert paused_until() is None
