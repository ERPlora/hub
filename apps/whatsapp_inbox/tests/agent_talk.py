"""A customer talking with the business by WhatsApp and the agent answering, for the end-to-end tests: erplora.com is
``base.tests.fake_gateway``, whose agent's door answers each turn as scripted and whose WhatsApp door takes each message,
and a tick of the worker is its real loop."""

import datetime as dt

from django.utils import timezone

from apps.agent.models import Assignment
from apps.appointment.tests.conftest import assign, make_member, make_service, make_settings
from apps.reservation.tests.conftest import open_week, set_rules
from apps.whatsapp_inbox.models.agent import Proposal
from apps.whatsapp_inbox.models.conversations import Conversation, Message
from apps.whatsapp_inbox.tests.conftest import NOW, connect, ctx_for, receive, run
from base.tests.agent_turns import wants

CHAT = "/internal/agent/turn"
SEND = "/internal/whatsapp/send"
LUCIA = "+34600111222"
THANKS = "Thanks for writing! Let me look and I will come straight back to you."
SORRY = "Sorry, I cannot answer you right now. Someone from the team will write to you here as soon as they can."


def door_takes(gateway, times: int) -> None:
    for number in range(times):
        gateway.reply(SEND, json={"wa_message_id": f"wamid.OUT{number}"})


def outbound() -> list[str]:
    return list(Message.objects.filter(direction="outbound").order_by("created_at", "id").values_list("body", flat=True))


def writes(text: str, number: int = 1, **fields) -> None:
    receive(f"wamid.IN{number}", "34600111222", contact_name="Lucía", text=text, sent_at=NOW.isoformat(), **fields)


def restaurant(**rules) -> None:
    connect()
    open_week()
    if rules:
        set_rules(**rules)


def salon(**rules) -> None:
    """A salon that cuts hair, with Marta, who does it."""
    connect()
    make_settings(**rules)
    assign(make_member("Marta"), make_service("Corte"))


def lucia(**fields):
    """Lucía's customer card."""
    return run("customer.customer.create", {"name": "Lucía Pérez", "phone": "600111222", **fields}, ctx_for("hub_owner"))


def in_days(days: int) -> dt.date:
    """Appointments and Reservations read the real calendar."""
    return timezone.localdate() + dt.timedelta(days=days)


def a_table(**fields) -> dict:
    """The agent books a table for four, three days from now."""
    asked = {"guest_name": "Lucía", "date": in_days(3).isoformat(), "time": "21:00", "party_size": 4}
    return wants("reservation.reservation.create", asked | fields)


def told(asked) -> str:
    """What a turn was asked with: the customer's new message and what was said before."""
    return asked.body["messages"][0]["content"]


def needs_attention() -> bool:
    return Conversation.objects.get().needs_attention


def proposals() -> list[tuple[str, str]]:
    return list(Proposal.objects.order_by("created_at", "id").values_list("operation", "status"))


def remove_the_agent(app: str = "whatsapp_inbox") -> None:
    Assignment.objects.update_or_create(app=app, defaults={"assigned": False})
