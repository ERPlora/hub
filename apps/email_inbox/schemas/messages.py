"""Schemas of reading the emails of a conversation: the inbox's thread, and the transcript the business's chat shows its
visitor."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from ninja import Field, Schema

from apps.email_inbox.schemas.conversations import ConversationPageIn, Page
from base.sensitive import CUSTOMER_CONTACT

Direction = Literal["inbound", "outbound"]


class MessageRefIn(Schema):
    id: UUID = Field(description="The email's id.")


class MessageListIn(ConversationPageIn):
    pass


class MessageAddressOut(Schema):
    address: str = Field(description="The address.")
    name: str = Field(description="The name beside it, if the email brings one.")


class MessageFileOut(Schema):
    id: str = Field(description="The file's id in the Hub, to open it.")
    name: str = Field(description="The file's name.")
    content_type: str = Field(description="Its type (application/pdf, image/png…).")
    size: int = Field(description="Its size, in bytes.")
    content_id: str = Field(description="How the email's formatting shows it inside (cid:), if it does.")


class MessageOut(Schema):
    id: UUID = Field(description="The email's id.")
    conversation_id: UUID = Field(description="Its conversation.")
    direction: Direction = Field(description="inbound (the other side) or outbound (the business).")
    origin: Literal["mailbox", "hub", "chat"] = Field(
        description="hub: sent from the Hub; mailbox: read from the mailbox (the other side's, or sent from another "
        "mail program); chat: written by the business's chat for its visitor."
    )
    status: Literal["received", "queued", "sending", "sent", "failed"] = Field(
        description="received; or, for what the Hub sends: queued and sending (on its way), sent or failed."
    )
    from_name: str = Field(
        description="Who sent it, as the thread says it: the name its sender gives, else their address (masked to "
        "whoever does not see the customers' contact details)."
    )
    from_address: str | None = Field(description="The sender's address.", json_schema_extra=CUSTOMER_CONTACT)
    to: list[MessageAddressOut] | None = Field(description="Whom it was sent to.", json_schema_extra=CUSTOMER_CONTACT)
    cc: list[MessageAddressOut] | None = Field(description="Who had a copy.", json_schema_extra=CUSTOMER_CONTACT)
    reply_to: list[MessageAddressOut] | None = Field(
        description="Where its sender asks for the reply, if not to themself.", json_schema_extra=CUSTOMER_CONTACT
    )
    subject: str = Field(description="Its subject.")
    sent_at: datetime = Field(description="When it was sent.")
    text: str = Field(description="Its text, without what it quotes.")
    quoted: str = Field(description="What it quotes of the earlier emails, folded on screen.")
    html: str = Field(description="Its formatting, sanitized: nothing active and no image from outside.")
    attachments: list[MessageFileOut] = Field(description="Its files; each one stays in the mailbox until opened.")
    incomplete: bool = Field(description="It could not be read whole: what could be read.")
    sent_by_name: str = Field(description="Who sent it from the Hub; empty for anything else.")
    error_code: str = Field(description="Why it was not sent: the server's code.")
    error_message: str = Field(description="Why it was not sent: the server's answer.")
    answers_id: UUID | None = Field(
        description="The email of this conversation it answers (by its In-Reply-To); empty if it has none or the "
        "conversation does not have it."
    )


class MessagePage(Page[MessageOut]):
    pass


class TranscriptIn(Schema):
    conversation_id: UUID = Field(description="The conversation the chat follows.")
    before: UUID | None = Field(
        None, description="The id of the oldest message already read: only the ones before it. Empty: the newest."
    )
    limit: int = Field(50, ge=1, le=100, description="How many, at most 100.")


class TranscriptFileOut(Schema):
    id: str = Field(description="The file's id in the Hub.")
    name: str = Field(description="The file's name.")
    content_type: str = Field(description="Its type.")
    size: int = Field(description="Its size, in bytes.")


class TranscriptMessageOut(Schema):
    id: UUID = Field(description="The message's id.")
    direction: Direction = Field(description="inbound (the visitor) or outbound (the business).")
    author_name: str = Field(description="Who wrote it: the visitor, or who answered for the business.")
    text: str = Field(description="What it says, without what it quotes.")
    created_at: datetime = Field(description="When it was sent.")
    attachments: list[TranscriptFileOut] = Field(description="Its files.")


class TranscriptOut(Schema):
    messages: list[TranscriptMessageOut] = Field(description="The messages, oldest first.")
    has_more: bool = Field(description="Whether there are older ones.")
