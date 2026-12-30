"""Schemas of reading the emails of a conversation: the inbox's thread."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema

from apps.email_inbox.schemas.conversations import A_CONVERSATION, ConversationPageIn, Page
from base.schemas.assistant import names
from base.sensitive import CUSTOMER_CONTACT

Direction = Literal["inbound", "outbound"]

MOVED_EMAIL = gettext_noop("Email moved")
AN_EMAIL = names("email_inbox.message.find")


class MessageRefIn(Schema):
    id: UUID = Field(title=MOVED_EMAIL, description="The email's id.", json_schema_extra=AN_EMAIL)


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
    origin: Literal["mailbox", "hub"] = Field(
        description="hub: sent from the Hub; mailbox: read from the mailbox (the other side's, or sent from another "
        "mail program)."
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
    bcc: list[MessageAddressOut] | None = Field(
        description="Who had a copy unseen by the others: only in what the Hub sent.", json_schema_extra=CUSTOMER_CONTACT
    )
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


class MoveBackIn(Schema):
    id: UUID = Field(
        title=MOVED_EMAIL, description="The email moved to a conversation of its own.", json_schema_extra=AN_EMAIL
    )
    conversation_id: UUID = Field(
        title=gettext_noop("Back in"),
        description="The conversation it came from, of its same account.",
        json_schema_extra=A_CONVERSATION,
    )


class MovedOut(Schema):
    id: UUID = Field(description="The email moved.")
    conversation_id: UUID = Field(description="The conversation it is in now.")
    from_conversation_id: UUID = Field(
        description="The one it left: what «Undo» puts it back in. It leaves the inbox when it is left without emails."
    )
