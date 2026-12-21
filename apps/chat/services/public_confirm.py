"""The chat page opened with an email's link confirms that email: the provisional key of the browser that started its
conversation opens it no more, and only the email's link does; and the emails of the team's answers carry what it wrote
from then on. The page asks for it with the link's key, as nobody signed in; serving the page's HTML confirms nothing."""

from django.utils import timezone, translation
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.chat.keys import is_email_key
from apps.chat.queries.public import PUBLIC, by_key
from apps.chat.schemas.public import PublicConfirmIn, PublicConfirmOut


# Not an assistant tool: the chat page's write, for its visitor. It sends nothing to anybody: no reCAPTCHA.
@operation(
    "chat.public.confirm", kind="command", permission=PUBLIC, input=PublicConfirmIn, output=PublicConfirmOut, ai=INTERNAL
)
def public_confirm(ctx: OperationContext, data: PublicConfirmIn) -> dict:
    with translation.override(ctx.language):
        conversation = by_key(data.key, lock=True)
    confirmed = not conversation.provisional_hash and conversation.email_confirmed_at is not None
    if is_email_key(data.key, conversation) and not confirmed:
        conversation.provisional_hash = ""
        conversation.email_confirmed_at = conversation.email_confirmed_at or timezone.now()
        conversation.save(update_fields=["provisional_hash", "email_confirmed_at", "updated_at"])
    return {}
