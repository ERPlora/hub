"""The name of whoever writes a message, over its text (WHATSAPP_INBOX-F40): WhatsApp shows the customer the business's
number alone, so only the text can say it."""

from django.utils.translation import ngettext
from live.context import OperationContext
from live.errors import InvalidPayload

from apps.whatsapp_inbox.queries.settings import signs_messages
from apps.whatsapp_inbox.schemas.sending import MAX_TEXT
from base.assistant import on_behalf
from base.permissions import is_a_person
from base.queries.people import team_name
from base.services.sessions import acting_hub_user


def signed(ctx: OperationContext, text: str | None) -> str | None:
    """``text`` under the name of the person of ``ctx`` when the business signs its messages; as it is for a template
    (no text), for what the assistant sends and for whatever is no person."""
    if not text or on_behalf.of_a_person() or not is_a_person(ctx.actor) or not signs_messages():
        return text
    # An asterisk of the name would close WhatsApp's bold before its end.
    name = " ".join(team_name(acting_hub_user(ctx)).replace("*", "").split())
    if not name:
        return text
    signature = f"*{name}*\n"
    if len(signature) + len(text) > MAX_TEXT:
        fits = MAX_TEXT - len(signature)
        message = ngettext(
            "With your name in front, the message can have up to %(count)d character: shorten it.",
            "With your name in front, the message can have up to %(count)d characters: shorten it.",
            fits,
        ) % {"count": fits}
        raise InvalidPayload(message, fields={"text": message})
    return signature + text
