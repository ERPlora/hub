"""The customer stops the emails of a conversation, or asks for them again, from the chat page with the key of its emails
(CHAT-F18): never with a provisional key, or whoever starts with another's email could keep its link from its owner.
Stopped, no answer of that conversation is emailed, not even one waiting for its next try; asked for again, the next
answer is, and none of those written meanwhile, which never waited for an email."""

from django.utils import timezone, translation
from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.outbox import record_event

from apps.chat import events
from apps.chat.models import Message
from apps.chat.queries.public import PUBLIC, by_email_key
from apps.chat.schemas.public import PublicEmailsIn, PublicEmailsOut

#: The emails that have not left yet.
UNSENT = (Message.EmailStatus.QUEUED, Message.EmailStatus.SENDING)


# Not an assistant tool: the chat page's write, for its visitor. It sends nothing to anybody: no reCAPTCHA.
@operation(
    "chat.public.set_emails", kind="command", permission=PUBLIC, input=PublicEmailsIn, output=PublicEmailsOut, ai=INTERNAL
)
def set_emails(ctx: OperationContext, data: PublicEmailsIn) -> dict:
    with translation.override(ctx.language):
        conversation = by_email_key(data.key, lock=True)
    if data.emails == (conversation.unsubscribed_at is None):
        return {"emails": data.emails}
    conversation.unsubscribed_at = None if data.emails else timezone.now()
    conversation.save(update_fields=["unsubscribed_at", "updated_at"])
    if not data.emails:
        Message.objects.filter(conversation=conversation, email_status__in=UNSENT).update(
            email_status=Message.EmailStatus.NONE, email_due_at=None
        )
    record_event(ctx, events.EMAILS_CHANGED, {"id": str(conversation.id), "emails": data.emails})
    return {"emails": data.emails}
