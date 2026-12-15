"""The email to the customer with the answers the chat page has not shown (CHAT-F10): when it is due, the ``pending`` its
task declares in ``apps.py``, and the email itself.

An answer of the team is due 3 minutes after it was written while it is newer than what the page showed
(``customer_seen_at``) and than what an email carried (``customer_emailed_until``); a conversation another delivery
holds is due when its hold (``email_claimed_until``) ends. A demo sends nothing: anybody takes one, and its answers would
leave from the platform's mailbox to any address typed on its page.
"""

import datetime as dt
import uuid

from django.db.models import F, Min, OuterRef, Prefetch, Q, QuerySet, Subquery
from django.db.models.functions import Greatest
from django.template.loader import render_to_string
from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.chat.keys import key_for
from apps.chat.models import Attachment, Conversation, Message
from apps.chat.queries.conversations import RECEIVE
from apps.chat.queries.settings import page_url
from apps.chat.schemas import NoIn
from base.operations import business_name, is_demo_hub
from base.schemas.scheduler import PendingOut

#: How long the chat page has to show an answer before it goes by email.
WAIT = dt.timedelta(minutes=3)
#: How long a delivery holds a conversation's email before another one may take it, past the mail server's waits.
LEASE = dt.timedelta(minutes=10)
#: The same answers of the same conversation make the same email, which a mailbox that gets it twice shows once.
KEYS = uuid.UUID("2d4c8170-84b6-4884-94e4-364e1c0600ef")
SUBJECT = _("%(business)s has answered you in the chat")


def _after(mark: str) -> Q:
    return Q(**{f"conversation__{mark}__isnull": True}) | Q(created_at__gt=F(f"conversation__{mark}"))


def unseen() -> QuerySet[Message]:
    """The answers of the team neither the chat page showed nor an email carried."""
    return Message.objects.filter(author=Message.Author.TEAM).filter(_after("customer_seen_at"), _after("customer_emailed_until"))


def _waiting() -> QuerySet[Conversation]:
    oldest = unseen().filter(conversation=OuterRef("pk")).order_by("created_at").values("created_at")[:1]
    return Conversation.objects.annotate(first_unseen=Subquery(oldest)).filter(first_unseen__isnull=False)


def due(ctx: OperationContext, now: dt.datetime) -> QuerySet[Conversation]:
    """The conversations whose email is due at ``now``: an answer 3 minutes old and no delivery on it."""
    if is_demo_hub(ctx.scope):
        return Conversation.objects.none()
    return _waiting().filter(first_unseen__lte=now - WAIT).exclude(email_claimed_until__gt=now)


def reply_letter(ctx: OperationContext, row: Conversation) -> tuple[dict, dt.datetime]:
    """The email of ``row``'s answers not seen yet, in the conversation's language, and when its newest was written."""
    files = Prefetch("attachments", queryset=Attachment.objects.order_by("id"))
    answers = list(unseen().filter(conversation=row).order_by("created_at", "id").prefetch_related(files))
    until = answers[-1].created_at
    business = business_name(ctx.scope)
    with translation.override(row.language):
        said = {
            "business": business,
            "answers": [
                {
                    "author": answer.author_name or business,
                    "text": answer.text.strip(),
                    "files": ", ".join(file.name for file in answer.attachments.all()),
                }
                for answer in answers
            ],
            "link": f"{page_url(ctx)}#{key_for(row.id)}",
        }
        letter = {
            "to": row.email,
            "subject": str(SUBJECT) % {"business": business},
            "body": render_to_string("chat/reply_email.txt", said),
            "key": uuid.uuid5(KEYS, f"{row.id}:{until.isoformat()}"),
        }
    return letter, until


# Not an assistant tool: the scheduler asks it.
@operation("chat.reply_email.next_due", kind="query", permission=RECEIVE, input=NoIn, output=PendingOut, ai=INTERNAL)
def next_due(ctx: OperationContext, data: NoIn) -> dict:
    """When the first email to a customer is due (``chat.reply_email.run``); none when no answer waits."""
    if is_demo_hub(ctx.scope):
        return {"at": None}
    return _waiting().aggregate(at=Min(Greatest(F("first_unseen") + WAIT, "email_claimed_until")))
