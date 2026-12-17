"""The chat page opened with an email's link confirms that email: the provisional key of the browser that started its
conversation opens it no more, and only the email's link does. The page asks for it with the link's key, as nobody
signed in; serving the page's HTML confirms nothing."""

import hmac

from django.utils import translation
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.chat.keys import key_of
from apps.chat.queries.public import PUBLIC, by_key
from apps.chat.schemas.public import PublicConfirmIn, PublicConfirmOut


# Not an assistant tool: the chat page's write, for its visitor. It sends nothing to anybody: no reCAPTCHA.
@operation(
    "chat.public.confirm", kind="command", permission=PUBLIC, input=PublicConfirmIn, output=PublicConfirmOut, ai=INTERNAL
)
def public_confirm(ctx: OperationContext, data: PublicConfirmIn) -> dict:
    with translation.override(ctx.language):
        conversation = by_key(data.key, lock=True)
    if conversation.provisional_hash and hmac.compare_digest(data.key, key_of(ctx.scope, conversation)):
        conversation.provisional_hash = ""
        conversation.save(update_fields=["provisional_hash", "updated_at"])
    return {}
