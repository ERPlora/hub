"""What was said in a conversation before one of its messages: the one piece the automatic answers follow it with
(WHATSAPP_INBOX-F19, F21, F22, F24, F25)."""


from django.utils import timezone
from django.utils.translation import pgettext

from apps.whatsapp_inbox.models.conversations import WINDOW, Message
from base.business import business_zone

#: How many messages an answer hears before the new one, and how many characters they take at most, each turn whole.
MAX_TURNS = 20
MAX_CHARACTERS = 8000
#: The most characters of one message of the business: the menu it sent never pushes out what the customer said before.
MAX_BUSINESS_TURN = 600


def earlier_turns(message: Message) -> str:
    """The written messages of both sides in the 24 hours before ``message``, oldest first, or ``""`` when it starts the
    conversation. Ordered by when the Hub recorded each one, not by Meta's clock. Left out: what did not get to her, a
    reaction, what has no text and the old chats connecting the number brought."""
    rows = (
        Message.objects.filter(
            conversation_id=message.conversation_id,
            source=Message.Source.LIVE,
            created_at__lt=message.created_at,
            created_at__gte=message.created_at - WINDOW,
        )
        .exclude(status=Message.Status.FAILED)
        .exclude(kind="reaction")
        .exclude(body="")
        .order_by("-created_at", "-id")[:MAX_TURNS]
    )
    turns: list[str] = []
    room = MAX_CHARACTERS
    for row in rows:
        turn = turn_of(row)
        room -= len(turn) + 1
        if room < 0:
            break
        turns.append(turn)
    return "\n".join(reversed(turns))


def turn_of(row: Message) -> str:
    """``[2026-10-15 12:00] Customer: …``, by the clock of the business: «tomorrow» counts from its own message. Its
    other lines go indented, so nothing she writes reads as a message of the business or as the end of the quotation."""
    inbound = row.direction == Message.Direction.INBOUND
    who = pgettext("whatsapp message", "Customer") if inbound else pgettext("whatsapp message", "Business")
    body = row.body if inbound or len(row.body) <= MAX_BUSINESS_TURN else f"{row.body[:MAX_BUSINESS_TURN]}…"
    said = "\n  ".join(body.splitlines())
    return f"[{timezone.localtime(row.sent_at, business_zone()):%Y-%m-%d %H:%M}] {who}: {said}"
