"""The Hub's codes for what went wrong with a message or a template, and its words for them."""

from django.utils.translation import gettext_lazy as _

from apps.whatsapp_inbox.models.conversations import Message
from apps.whatsapp_inbox.models.templates import Template

# Why a message or a template did not go well. A message keeps the code and, for a reason of Meta's or a refusal of
# erplora.com's, their own words as they came, for support: the reader always gets the Hub's words, said when the row
# is read, in the reader's language, never in the one of whoever wrote it (Meta and the worker write in English).
NOT_CONNECTED = _(
    "WhatsApp is not connected. Connect the business's number in Settings to receive and send messages."
)
SEND_REFUSED = _("erplora.com did not send the message.")
#: Meta's 190, as erplora.com says it (``whatsapp.reconnect_needed``): only connecting the number again fixes it.
RECONNECT_NEEDED = _("WhatsApp's permission for your number expired: connect it again.")
SAAS_UNREACHABLE = _("erplora.com did not answer: the message has not left. Try again.")
#: Meta's 131042: the business pays Meta for its messages, and its Meta account has no payment method to do it with.
META_PAYMENT_MISSING_CODE = "131042"
META_PAYMENT_MISSING = _(
    "Meta needs a payment method on your WhatsApp Business account to send templates. Add one in Meta Business Suite."
)
SEND_UNKNOWN = _(
    "erplora.com did not confirm the message. Try again: it is never sent twice."
)
CONVERSATION_ERASED = _("The conversation was erased before the message left.")
WINDOW_CLOSED = _(
    "More than 24 hours have passed since the customer's last message: WhatsApp only lets you write to "
    "them with an approved template."
)
#: Meta's reasons for not delivering a message that a business meets on a normal day, by Meta's code.
META_UNDELIVERABLE_CODE = "131026"
META_UNDELIVERABLE = _(
    "The customer's number cannot receive WhatsApp messages: they may not have WhatsApp or may need to update it."
)
META_WINDOW_CLOSED_CODE = "131047"
META_MARKETING_LIMIT_CODE = "131049"
META_MARKETING_LIMIT = _(
    "Meta did not deliver it so that the customer does not get too many marketing messages. Try again later."
)
META_UNDELIVERED = _("Meta did not deliver the message. If it happens again, contact support.")
TEMPLATE_REFUSED = _("Meta did not accept the template.")
META_UNREACHABLE = _("Meta did not answer. Try again in a few minutes.")
META_RATE_LIMITED = _("Meta asks to wait before trying again. Try again in a few minutes.")
TEMPLATE_SAAS_UNREACHABLE = _("erplora.com did not answer: the template has not left. Try again.")
TEMPLATE_UNKNOWN = _("erplora.com did not confirm the template. Try again: it is never registered twice.")
DELETE_SAAS_UNREACHABLE = _("erplora.com did not answer: Meta still has the template. Try again.")
DELETE_UNKNOWN = _("erplora.com did not confirm that Meta deleted the template. Try again.")
#: The Hub's own code of a hand-over that could not take the header's file: it is no longer in the business's store.
HEADER_SAMPLE_MISSING_CODE = "whatsapp_inbox.header_sample_missing"
HEADER_SAMPLE_MISSING = _("The header's file is no longer in the business's files: choose it again with Edit.")
MESSAGE_HEADER_SAMPLE_MISSING = _(
    "The header's file is no longer in the business's files: send the template again choosing its file."
)

#: What starts every code of the Hub's own, never one of Meta's.
_HUB_CODE = "whatsapp_inbox."
SEND_REFUSED_CODE = "whatsapp_inbox.send_refused"
TEMPLATE_REFUSED_CODE = "whatsapp_inbox.template_refused"
SAAS_UNREACHABLE_CODE = "whatsapp_inbox.saas_unreachable"
SEND_UNKNOWN_CODE = "whatsapp_inbox.send_unknown"
#: A message's code → the Hub's words for it.
_MESSAGE_REASONS = {
    "whatsapp_inbox.meta_unreachable": META_UNREACHABLE,
    HEADER_SAMPLE_MISSING_CODE: MESSAGE_HEADER_SAMPLE_MISSING,
    "whatsapp_inbox.channel_not_connected": NOT_CONNECTED,
    "whatsapp_inbox.reconnect_needed": RECONNECT_NEEDED,
    SAAS_UNREACHABLE_CODE: SAAS_UNREACHABLE,
    SEND_UNKNOWN_CODE: SEND_UNKNOWN,
    "whatsapp_inbox.conversation_erased": CONVERSATION_ERASED,
    META_PAYMENT_MISSING_CODE: META_PAYMENT_MISSING,
    META_UNDELIVERABLE_CODE: META_UNDELIVERABLE,
    META_WINDOW_CLOSED_CODE: WINDOW_CLOSED,
    META_MARKETING_LIMIT_CODE: META_MARKETING_LIMIT,
}
#: A template's code → the Hub's words for it (the same for a hand-over and for a deletion).
_TEMPLATE_REASONS = {
    "whatsapp_inbox.meta_unreachable": META_UNREACHABLE,
    "whatsapp_inbox.meta_rate_limited": META_RATE_LIMITED,
    "whatsapp_inbox.channel_not_connected": NOT_CONNECTED,
    "whatsapp_inbox.reconnect_needed": RECONNECT_NEEDED,
    HEADER_SAMPLE_MISSING_CODE: HEADER_SAMPLE_MISSING,
}


def message_reason(row: Message) -> str:
    """Why it did not go well, in the reader's language: the Hub's words for each code it knows; for one of its own
    it no longer names (erplora.com's refusal among them), that erplora.com did not send it; for any other of Meta's,
    that Meta did not deliver it. Nothing for a message that went well."""
    if not (row.error_code or row.error_message):
        return ""
    own = _MESSAGE_REASONS.get(row.error_code)
    if own is not None:
        return str(own)
    return str(SEND_REFUSED if row.error_code.startswith(_HUB_CODE) else META_UNDELIVERED)


def template_reason(row: Template) -> str:
    """Why its last hand-over or deletion did not end well, in the reader's language (as ``message_reason``); with
    no answer, the deletion's words while it is being deleted and the hand-over's otherwise."""
    code = row.submit_error_code
    own = _TEMPLATE_REASONS.get(code)
    if own is not None:
        return str(own)
    deleting = row.delete_state == Template.DeleteState.PENDING
    if code == SAAS_UNREACHABLE_CODE:
        return str(DELETE_SAAS_UNREACHABLE if deleting else TEMPLATE_SAAS_UNREACHABLE)
    if code == SEND_UNKNOWN_CODE:
        return str(DELETE_UNKNOWN if deleting else TEMPLATE_UNKNOWN)
    if code == TEMPLATE_REFUSED_CODE and not row.submit_error:
        return str(TEMPLATE_REFUSED)
    return row.submit_error
