"""What the WhatsApp inbox tells: who waits for an answer, the bell's count and the device's notices (WHATSAPP_INBOX-F09),
and what somebody else assigned to a person (F07). A new message of an assigned conversation is told only to whoever
has it; one of an unassigned conversation, to everyone who reads the inbox."""

import dataclasses
import datetime as dt

import pytest
from live.errors import PermissionDenied

from apps.whatsapp_inbox.models.conversations import Conversation
from apps.whatsapp_inbox.tests.conftest import HUB_DB, NOW, at, card, connect, ctx_for, listed, receive, run
from base.api_keys import KeyCaller
from base.sensitive import VIEW_CUSTOMER_CONTACT

pytestmark = HUB_DB


# ── Who waits for an answer: the bell's count and the device's notices (WHATSAPP_INBOX-F09) ─────────────────


def answer(conversation: Conversation, text: str = "¡Hola! Sí, a las 17:00.") -> None:
    """The team answers ``conversation`` from the Hub (its delivery to erplora.com is left for after the COMMIT)."""
    run(
        "whatsapp_inbox.message.send",
        {"id": str(conversation.id), "text": text, "client_message_id": "0199e000-0000-7000-8000-0000000000f1"},
    )


def echo(phone: str, wa_id: str = "wamid.echo", minutes_ago: int = 1) -> None:
    """The business answers from its own phone: erplora.com hands the Hub the echo of that message."""
    receive(wa_id, phone, direction="outbound", text="Te llamo ahora", contact_name="", sent_at=at(minutes_ago))


def waiting_count(ctx=None) -> dict:
    return run("whatsapp_inbox.conversation.count_awaiting_reply", {}, ctx).model_dump()


def test_the_count_is_the_open_conversations_whose_last_message_is_the_customers(three):
    connect()
    answer(three["Ana"])
    echo("34600222222")
    receive("wamid.d", "34600444444", contact_name="Dora", sent_at=at(8))
    run("whatsapp_inbox.conversation.set_status", {"id": str(three["Carla"].id), "status": "pending"})
    receive("wamid.e", "34600555555", contact_name="Eva", sent_at=at(7))
    run("whatsapp_inbox.conversation.set_status", {"id": str(Conversation.objects.get(contact_name="Eva").id), "status": "closed"})
    receive("wamid.f", "34600666666", contact_name="Fina", sent_at=at(6))
    run("whatsapp_inbox.conversation.erase", {"id": str(Conversation.objects.get(contact_name="Fina").id)})

    # Answered from the Hub (Ana) or from the phone (Bea), pending (Carla), closed (Eva) or erased (Fina): only Dora waits.
    assert waiting_count(ctx_for("hub_employee")) == {"count": 1}


def test_with_nobody_waiting_the_count_is_one_row_of_zero():
    assert waiting_count() == {"count": 0}


def test_the_count_is_the_summarys_waiting_for_an_answer(three):
    run("whatsapp_inbox.conversation.set_status", {"id": str(three["Bea"].id), "status": "closed"})
    run("whatsapp_inbox.conversation.mark_read", {"id": str(three["Carla"].id)})
    echo("34600333333")
    summary = run("whatsapp_inbox.conversation.summary", {})
    # Carla, read and answered from the phone, is open but waits no more: open and waiting are not the same count.
    assert (summary.open, summary.awaiting_reply) == (2, 1)
    assert waiting_count()["count"] == summary.awaiting_reply


def test_the_waiting_filter_lists_whom_the_bell_counts_read_or_not(three):
    connect()
    run("whatsapp_inbox.conversation.mark_read", {"id": str(three["Ana"].id)})
    answer(three["Bea"])
    run("whatsapp_inbox.conversation.set_status", {"id": str(three["Carla"].id), "status": "pending"})
    receive("wamid.d", "34600444444", contact_name="Dora", sent_at=at(8))
    echo("34600444444")
    receive("wamid.e", "34600555555", contact_name="Eva", sent_at=at(7))
    run("whatsapp_inbox.conversation.set_status", {"id": str(Conversation.objects.get(contact_name="Eva").id), "status": "closed"})
    Conversation.objects.filter(contact_name__in=["Dora", "Eva"]).update(needs_attention=True)

    # Ana was opened and read but nobody answered her; Dora's automatic answer could not help her. Eva, closed, waits no
    # more, marked or not.
    assert sorted(listed({"awaiting_reply": True}, ctx_for("hub_employee"))) == ["+34600111111", "+34600444444"]
    assert len(listed({"awaiting_reply": True})) == waiting_count()["count"]
    assert sorted(listed({"awaiting_reply": False})) == ["+34600222222", "+34600333333", "+34600555555"]
    # «Unread» is another question: Ana, already read, is not there.
    assert listed({"status": "open", "unread": True}) == ["+34600444444"]


def test_a_customer_writing_again_counts_her_again(three):
    connect()
    answer(three["Ana"])
    run("whatsapp_inbox.conversation.set_status", {"id": str(three["Bea"].id), "status": "closed"})
    assert waiting_count() == {"count": 1}
    # After the answer (sent at NOW, the fixed clock): Ana writes again, and Bea, closed, opens it again by writing.
    later = (NOW + dt.timedelta(minutes=1)).isoformat()
    receive("wamid.a2", "34600111111", contact_name="Ana", text="¿Y el jueves?", sent_at=later)
    receive("wamid.b2", "34600222222", contact_name="Bea", text="Otra cosa", sent_at=later)
    assert waiting_count() == {"count": 3}


def notices(params=None, ctx=None) -> list[dict]:
    return run("whatsapp_inbox.conversation.notices", params or {}, ctx).model_dump(mode="json")["rows"]


def test_the_notices_are_the_customers_left_waiting_the_newest_first(three):
    lopez = card("Ana López", "600111111")
    run("whatsapp_inbox.conversation.link_customer", {"id": str(three["Ana"].id), "customer_id": str(lopez.id)})
    receive("wamid.c2", "34600333333", contact_name="Carla", text="¿Me confirmas?", sent_at=at(2))

    rows = notices(ctx=ctx_for("hub_employee"))

    assert [(row["id"], row["display_name"], row["last_message_preview"]) for row in rows] == [
        (str(three["Carla"].id), "Carla", "¿Me confirmas?"),
        (str(three["Ana"].id), "Ana López", "Hola, ¿tenéis hora mañana?"),
        (str(three["Bea"].id), "Bea", "Hola, ¿tenéis hora mañana?"),
    ]
    # Each one is the customer's last message: a new one is told again.
    assert [row["at"] for row in rows] == [
        (NOW - dt.timedelta(minutes=minutes)).isoformat().replace("+00:00", "Z") for minutes in (2, 10, 20)
    ]


def test_an_answered_pending_closed_erased_or_old_conversation_is_not_told(three):
    connect()
    answer(three["Ana"])
    run("whatsapp_inbox.conversation.set_status", {"id": str(three["Bea"].id), "status": "pending"})
    run("whatsapp_inbox.conversation.erase", {"id": str(three["Carla"].id)})
    receive("wamid.d", "34600444444", contact_name="Dora", sent_at=at(25 * 60))
    receive("wamid.e", "34600555555", contact_name="", sent_at=at(3))

    # Dora wrote 25 hours ago (beyond the last day); a customer with no WhatsApp name is told by her number.
    assert [row["display_name"] for row in notices()] == ["+34600555555"]
    assert [row["display_name"] for row in notices({"since": at(26 * 60)})] == ["+34600555555", "Dora"]
    assert len(notices({"since": at(26 * 60), "limit": 1})) == 1


def test_the_notices_are_whoever_may_read_the_inbox(three):
    with pytest.raises(PermissionDenied):
        notices(ctx=ctx_for("nobody"))
    with pytest.raises(PermissionDenied):
        waiting_count(ctx_for("nobody"))


# ── What somebody else assigned to a person (WHATSAPP_INBOX-F07) ────────────────────────────────────────────────────


@pytest.fixture
def team(make_user):
    """Sara (manager), and Luis and Marta (employees), who read the inbox."""
    return {
        "sara": make_user("sara", first_name="Sara", role="hub_manager"),
        "luis": make_user("luis", first_name="Luis"),
        "marta": make_user("marta", first_name="Marta"),
    }


def give(conversation: Conversation, to, by, role: str = "hub_manager") -> None:
    payload = {"id": str(conversation.id), **({"assignee": "me"} if to is by else {"assignee_id": str(to.person.id)})}
    run("whatsapp_inbox.conversation.assign", payload, ctx_for(role, actor=by))


def as_employee(user):
    return ctx_for("hub_employee", actor=user)


def assigned_count(user) -> int:
    return run("whatsapp_inbox.conversation.count_assigned", {}, as_employee(user)).count


def assigned_notices(user, params=None, ctx=None) -> list[dict]:
    rows = run("whatsapp_inbox.conversation.assigned_notices", params or {}, ctx or as_employee(user))
    return rows.model_dump(mode="json")["rows"]


def test_the_bell_counts_what_somebody_else_assigned_to_the_person_still_waiting(three, team):
    connect()
    receive("wamid.d", "34600444444", contact_name="Dora", sent_at=at(8))
    dora = Conversation.objects.get(contact_name="Dora")
    for conversation in (three["Ana"], three["Bea"], three["Carla"], dora):
        give(conversation, team["luis"], team["sara"])
    answer(three["Bea"])
    run("whatsapp_inbox.conversation.set_status", {"id": str(three["Carla"].id), "status": "pending"})
    run("whatsapp_inbox.conversation.erase", {"id": str(dora.id)})
    receive("wamid.e", "34600555555", contact_name="Eva", sent_at=at(7))
    give(Conversation.objects.get(contact_name="Eva"), team["marta"], team["sara"])
    receive("wamid.f", "34600666666", contact_name="Fina", sent_at=at(6))
    give(Conversation.objects.get(contact_name="Fina"), team["luis"], team["luis"], role="hub_employee")

    # Answered (Bea), pending (Carla), erased (Dora), Marta's (Eva) or taken by Luis himself (Fina): only Ana counts.
    assert assigned_count(team["luis"]) == 1
    assert assigned_count(team["marta"]) == 1
    assert assigned_count(team["sara"]) == 0


def test_the_device_is_told_each_assignment_by_somebody_else_with_who_and_what_she_wrote(three, team):
    give(three["Ana"], team["luis"], team["sara"])
    give(three["Bea"], team["luis"], team["luis"], role="hub_employee")
    give(three["Carla"], team["marta"], team["sara"])

    [row] = assigned_notices(team["luis"])
    assert (row["id"], row["display_name"], row["last_message_preview"]) == (
        str(three["Ana"].id),
        "Ana",
        "Hola, ¿tenéis hora mañana?",
    )
    assert row["at"] == NOW.isoformat().replace("+00:00", "Z")
    assert assigned_notices(team["sara"]) == []


def test_assigned_again_is_told_again_and_an_old_assignment_is_not(three, team, fixed_clock, monkeypatch):
    monkeypatch.setattr(fixed_clock, "now", lambda: NOW - dt.timedelta(hours=25))
    give(three["Carla"], team["luis"], team["sara"])
    monkeypatch.setattr(fixed_clock, "now", lambda: NOW)
    give(three["Ana"], team["luis"], team["sara"])
    first = assigned_notices(team["luis"])
    give(three["Ana"], team["marta"], team["sara"])
    later = NOW + dt.timedelta(minutes=5)
    monkeypatch.setattr(fixed_clock, "now", lambda: later)
    give(three["Ana"], team["luis"], team["sara"])

    # Carla was given to him 25 hours ago, beyond the last day, unless the device asks from further back.
    assert [row["id"] for row in first] == [str(three["Ana"].id)]
    assert [row["at"] for row in assigned_notices(team["luis"])] == [later.isoformat().replace("+00:00", "Z")]
    since = (NOW - dt.timedelta(hours=26)).isoformat()
    assert len(assigned_notices(team["luis"], {"since": since})) == 2
    assert len(assigned_notices(team["luis"], {"since": since, "limit": 1})) == 1


def test_whoever_does_not_see_the_contact_reads_the_number_masked(team):
    receive("wamid.n", "34611222333", contact_name="", sent_at=at(3))
    give(Conversation.objects.get(), team["luis"], team["sara"])
    ctx = as_employee(team["luis"])
    hidden = dataclasses.replace(ctx, permissions=ctx.permissions - {VIEW_CUSTOMER_CONTACT})

    assert [row["display_name"] for row in assigned_notices(team["luis"])] == ["+34611222333"]
    assert [row["display_name"] for row in assigned_notices(team["luis"], ctx=hidden)] == ["+346••••2333"]


def test_a_new_message_is_told_only_to_whoever_has_the_conversation(three, team, fixed_clock, monkeypatch):
    give(three["Ana"], team["luis"], team["sara"])
    later = NOW + dt.timedelta(minutes=1)
    monkeypatch.setattr(fixed_clock, "now", lambda: later)
    receive("wamid.c2", "34600333333", contact_name="Carla", text="¿Me confirmas?", sent_at=later.isoformat())
    give(three["Carla"], team["luis"], team["sara"])
    receive("wamid.c3", "34600333333", contact_name="Carla", text="¿Hola?", sent_at=(later + dt.timedelta(minutes=1)).isoformat())

    # Ana wrote before she was given to Luis (the assignment told him); Carla wrote again after. Bea has nobody.
    assert {row["display_name"] for row in notices(ctx=as_employee(team["luis"]))} == {"Bea", "Carla"}
    assert {row["display_name"] for row in notices(ctx=as_employee(team["marta"]))} == {"Bea"}
    # An API key or an automation has nobody's assignment to respect: it reads everyone waiting, as before assigning.
    key = ctx_for("hub_admin", actor=KeyCaller(key_id="k1", name="Agenda", prefix="erpk_live_ab"))
    assert {row["display_name"] for row in notices(ctx=key)} == {"Ana", "Bea", "Carla"}
    # The bell still counts everyone waiting: it is the team's list.
    assert waiting_count(as_employee(team["marta"])) == {"count": 3}


def test_what_was_assigned_is_read_by_whoever_may_read_the_inbox():
    with pytest.raises(PermissionDenied):
        run("whatsapp_inbox.conversation.count_assigned", {}, ctx_for("nobody"))
    with pytest.raises(PermissionDenied):
        run("whatsapp_inbox.conversation.assigned_notices", {}, ctx_for("nobody"))
