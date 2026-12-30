"""What was said in a conversation before one of its messages: the one piece the automatic answers follow it with
(WHATSAPP_INBOX-F19, F21, F22, F24, F25)."""

from collections.abc import Iterable, Iterator
from itertools import groupby, islice

from django.utils import timezone
from django.utils.translation import pgettext

from apps.whatsapp_inbox.models.conversations import WINDOW, Message
from base.business import business_zone

#: How many turns an answer hears before the new message, and how many characters they take at most. A turn is a message
#: of the customer, whole, or the messages of the business in a row, as a menu goes: they share ``MAX_BUSINESS_TURN``
#: characters, each cut the same, so a menu, even sent more than once, leaves room for what the customer said before it.
MAX_TURNS = 20
MAX_CHARACTERS = 8000
MAX_BUSINESS_TURN = 1800
#: The most messages read for those turns.
MAX_MESSAGES = 200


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
        .order_by("-created_at", "-id")[:MAX_MESSAGES]
    )
    turns: list[str] = []
    room = MAX_CHARACTERS
    for turn in islice(_turns(rows), MAX_TURNS):
        room -= len(turn) + 1
        if room < 0:
            break
        turns.append(turn)
    return "\n".join(reversed(turns))


def _turns(rows: Iterable[Message]) -> Iterator[str]:
    """The turns of ``rows``, both newest first."""
    for direction, group in groupby(rows, key=lambda row: row.direction):
        if direction == Message.Direction.INBOUND:
            yield from map(turn_of, group)
        else:
            said = list(group)
            yield "\n".join(turn_of(row, MAX_BUSINESS_TURN // len(said)) for row in reversed(said))


def turn_of(row: Message, most: int | None = None) -> str:
    """``[2026-10-15 12:00] Customer: …``, by the clock of the business: «tomorrow» counts from its own message. Its
    other lines go indented, so nothing she writes reads as a message of the business or as the end of the quotation. Cut at ``most``
    characters."""
    inbound = row.direction == Message.Direction.INBOUND
    who = pgettext("whatsapp message", "Customer") if inbound else pgettext("whatsapp message", "Business")
    body = row.body if most is None or len(row.body) <= most else f"{row.body[:most]}…"
    said = "\n  ".join(body.splitlines())
    return f"[{timezone.localtime(row.sent_at, business_zone()):%Y-%m-%d %H:%M}] {who}: {said}"
