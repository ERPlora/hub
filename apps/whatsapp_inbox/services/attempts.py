"""A message sent again with its key (WHATSAPP_INBOX-F32, F33): the answer of the first try may have been lost on its
way, and the retry gets the message that try kept instead of a second one. The key with another text, another template
or other values is another message: it is refused, never answered with the earlier one as if it were the new one."""

from collections.abc import Callable
from uuid import UUID

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict

from apps.whatsapp_inbox.formatting import whatsapp_text
from apps.whatsapp_inbox.models.conversations import Message
from apps.whatsapp_inbox.schemas.sending import TemplateSendIn

KEY_REUSED = _("Another message was already sent with this message's key. Send this one with a key of its own.")


def sent_message(key: UUID) -> Message | None:
    return Message.objects.select_related("sent_by").filter(client_message_id=key).first()


def kept_before(
    ctx: OperationContext,
    key: UUID | None,
    text: str | None,
    template: TemplateSendIn | None,
    as_kept: Callable[[str], str | None] = whatsapp_text,
) -> Message | None:
    """The message an earlier send with ``key`` kept, if it is this one: ``text``, as ``as_kept`` turns it into what
    the message keeps, or ``template``."""
    message = None if key is None else sent_message(key)
    if message is None or _same(message, text, template, as_kept):
        return message
    with translation.override(ctx.language):
        raise Conflict(str(KEY_REUSED), code="whatsapp_inbox.attempt_key_reused")


def _same(message: Message, text: str | None, template: TemplateSendIn | None, as_kept: Callable[[str], str | None]) -> bool:
    if message.kind == "text":
        return bool(text) and message.body == as_kept(text)
    return template is not None and _same_template(message, template)


def _same_template(message: Message, template: TemplateSendIn) -> bool:
    """Its name, its language when said, its values and its header's file when one is chosen: without them, the only
    language and the template's own file, as the first try had them."""
    return (
        message.template_name == template.name
        and (not template.language or template.language == message.template_language)
        and message.template_variables == list(template.variables)
        and template.header_sample in (None, message.header_sample_id)
    )
