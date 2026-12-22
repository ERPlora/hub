"""The email of each answer of the team to the customer (CHAT-F10), with what the team wrote once the customer confirmed
the email, and the one with the conversation's link for whoever wrote in it with its email and no key (CHAT-F11): what
they say, and when one is due, the ``pending`` their task declares in ``apps.py``.

An answer's email is due when its next try comes (``email_due_at``): a minute after the answer, in case its delivery
after the COMMIT was lost; after a try the mail server could not take, twice as long as the wait before; and, while a
delivery holds it, when its hold ends.
"""

import datetime as dt

from django.db.models import Min, Q, QuerySet
from django.template.loader import render_to_string
from django.utils import formats, timezone, translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.chat.keys import key_of
from apps.chat.models import Message
from apps.chat.queries.conversations import RECEIVE
from apps.chat.queries.settings import page_url
from apps.chat.schemas import NoIn
from base.business import business_zone
from base.operations import business_name
from base.schemas.scheduler import PendingOut

#: The wait before the first try again; each further one waits twice as long.
RETRY = dt.timedelta(minutes=1)
#: The tries of one email before it is given up, about two hours after its answer.
TRIES = 8
#: The query of the conversation's link that makes the chat page ask whether to stop these emails.
UNSUBSCRIBE_MARK = "emails=off"
SUBJECT = _("%(business)s answered you in the chat")
LINK_SUBJECT = _("Your conversation with %(business)s")


def due(now: dt.datetime) -> QuerySet[Message]:
    """The answers whose email is due at ``now``."""
    return Message.objects.filter(email_due_at__lte=now)


def claimable(now: dt.datetime) -> Q:
    """An email no delivery holds: due, or waiting for the delivery that its answer left after the COMMIT."""
    return Q(email_due_at__lte=now) | Q(email_status=Message.EmailStatus.QUEUED, email_tries=0)


def next_try(tries: int, now: dt.datetime) -> dt.datetime:
    """When to try again an email the mail server could not take on its ``tries``-th try."""
    return now + RETRY * 2 ** (tries - 1)


def letter_of(ctx: OperationContext, message: Message) -> dict:
    """The email of ``message`` to the customer of its conversation, in the conversation's language: an answer of the
    team, or the conversation's link for a message of the customer's. An answer to an email nobody confirmed yet says
    only that the business answered: what the team wrote never leaves ERPlora's address for an email anybody typed."""
    conversation = message.conversation
    link = f"{page_url(ctx)}/{key_of(ctx.scope, conversation)}"
    with translation.override(conversation.language):
        business = business_name(ctx.scope)
        said = {"business": business, "link": link, "unsubscribe": f"{link}?{UNSUBSCRIBE_MARK}"}
        if message.author == Message.Author.CUSTOMER:
            subject, template = LINK_SUBJECT, "chat/link_email.txt"
        elif conversation.email_confirmed_at is None:
            subject, template = SUBJECT, "chat/reply_notice.txt"
        else:
            subject, template = SUBJECT, "chat/reply_email.txt"
            said |= _answer(message)
        return {
            "to": conversation.email,
            "subject": str(subject) % {"business": business},
            "body": render_to_string(template, said),
            "key": message.id,
        }


def _answer(message: Message) -> dict:
    return {
        "author": message.author_name,
        "when": formats.date_format(timezone.localtime(message.created_at, business_zone()), "DATETIME_FORMAT"),
        "text": message.text,
        "files": message.attachments.count(),
    }


# Not an assistant tool: the scheduler asks it.
@operation("chat.reply_email.next_due", kind="query", permission=RECEIVE, input=NoIn, output=PendingOut, ai=INTERNAL)
def next_due(ctx: OperationContext, data: NoIn) -> dict:
    """When the first email of an answer is due (``chat.reply_email.run``); none when every one has ended."""
    return Message.objects.aggregate(at=Min("email_due_at"))
