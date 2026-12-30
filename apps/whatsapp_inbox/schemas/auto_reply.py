"""What an automatic reply sends, and whether it went (WHATSAPP_INBOX-F41)."""

from uuid import UUID

from ninja import Field, Schema

from apps.whatsapp_inbox.schemas.fields import _text
from base.sensitive import CUSTOMER_CONTACT


class AutoReplyIn(Schema):
    phone: _text(32) = Field(
        description="The customer's number, exactly in international format (+34600111222): only the conversation of "
        "that number in this business is written to, never a new one.",
        json_schema_extra=CUSTOMER_CONTACT,
    )
    text: _text(4096, 1) = Field(description="The message, sent as it is.")
    catalog: _text(2000) = Field(
        "",
        description="The menu, or the services with their prices, sent after the message as messages of their own: `all`, "
        "or the names of the categories to send, one per line. Empty: none.",
    )
    after_yes: bool = Field(
        False,
        description="True: it answers a change a person just approved, so it goes also while a person has the "
        "conversation.",
    )


class AutoReplyOut(Schema):
    sent: bool = Field(description="false: nothing was sent, because a person of the team has the conversation.")
    message_id: UUID | None = Field(description="The message sent, if any (the first, when the menu follows it).")
