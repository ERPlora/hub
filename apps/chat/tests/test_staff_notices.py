"""A visitor's message from the business's chat page, as the team hears it: it lands in the Email inbox, so the bell's
count of customers waiting and the device's notice tell whoever reaches the chat's account, and nobody else."""

import uuid

from live.live_registry import live_registry
from live.models import OutboxEvent
from live.operations import get

from apps.chat.models import Settings
from apps.email_inbox.models import Conversation as InboxConversation
from apps.email_inbox.tests.conftest import as_person, make_account, make_user
from base.schemas.bell import BellCountersIn
from base.schemas.home import NoticeListIn

from .conftest import HUB_DB, named, run, visitor

pytestmark = HUB_DB

CARMEN = {"name": "Carmen Ruiz", "email": "carmen@correo.example"}

__all__ = ["make_user"]


def inbox_bell(ctx) -> dict[str, int]:
    counters = get("base.bell.counters")(ctx, BellCountersIn()).model_dump(mode="json")["counters"]
    return {row["key"]: row["count"] for row in counters if row["app"] == "email_inbox"}


def inbox_notices(ctx) -> list[tuple[str, str, str, str]]:
    told = get("base.notice.list")(ctx, NoticeListIn()).model_dump(mode="json")["notices"]
    return [(row["key"], row["title"], row["body"], row["route"]) for row in told if row["app"] == "email_inbox"]


def test_a_visitors_chat_message_rings_the_bell_and_the_device_of_whoever_reaches_the_chats_account(make_user):
    named("Salón Aurora")
    luis = make_user("luis", first_name="Luis")
    sara = make_user("sara", first_name="Sara", role="hub_manager")
    Settings.objects.create(account=make_account("citas@salonaurora.example", people=(luis.person,)))
    with_access, without_access = as_person(luis), as_person(sara, role="hub_manager")
    assert inbox_bell(with_access) == {}
    assert inbox_notices(with_access) == []

    payload = {"text": "¿Tenéis hueco el sábado?", "client_key": "0193c9f0-0000-7000-8000-000000000001"}
    run("chat.public.send", {**payload, "name": "Carmen Ruiz", "email": "carmen@correo.example"}, visitor())

    chat = InboxConversation.objects.get()
    assert (chat.channel, chat.status, chat.view, chat.unread_count) == ("chat", "open", "important", 1)
    assert inbox_bell(with_access) == {"email_inbox.awaiting_reply": 1}
    assert inbox_notices(with_access) == [
        (
            "email_inbox.awaiting_reply",
            "Email · Carmen Ruiz",
            "Chat with Salón Aurora",
            f"/email_inbox/inbox?conversation={chat.id}",
        )
    ]
    assert inbox_bell(without_access) == {}
    assert inbox_notices(without_access) == []
    told = set(OutboxEvent.objects.values_list("name", flat=True))
    assert "email_inbox.message.received" in told
    assert {"base.bell.counters", "base.notice.list"} <= live_registry.affected(["email_inbox.message.received"])


def test_a_visitors_message_after_the_conversation_was_given_is_told_only_to_whoever_has_it(make_user):
    luis = make_user("luis", first_name="Luis")
    marta = make_user("marta", first_name="Marta")
    sara = make_user("sara", first_name="Sara", role="hub_manager")
    people = (luis.person, marta.person, sara.person)
    Settings.objects.create(account=make_account("citas@salonaurora.example", people=people))
    sent = run("chat.public.send", {"text": "Hola", "client_key": str(uuid.uuid4()), **CARMEN}, visitor())
    chat = InboxConversation.objects.get()
    give = {"id": str(chat.id), "assignee_id": str(luis.person.id)}
    run("email_inbox.conversation.assign", give, as_person(sara, role="hub_manager"))

    again = {"text": "¿Seguís ahí?", "client_key": str(uuid.uuid4()), "key": sent.key}
    run("chat.public.send", again, visitor())

    chat.refresh_from_db()
    assert chat.last_inbound_stored_at >= chat.assigned_at
    # Luis hears the assignment and the message written after it; Marta, who also sees the chat, hears neither.
    assert {row[0] for row in inbox_notices(as_person(luis))} == {"email_inbox.assigned", "email_inbox.awaiting_reply"}
    assert inbox_notices(as_person(marta)) == []
