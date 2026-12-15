"""The email to the team when nobody reads a customer's message in 5 minutes (CHAT-F15): when it is due, the ``pending``
its task declares in ``apps.py``, and who gets it, saying what.

A conversation is due 5 minutes after its first unread message (``unread_since``) while the team has not been told of
it (``team_alerted_at``); one another delivery holds is due when its hold (``alert_claimed_until``) ends. It goes to
whoever of the business has an account, an email and the chat's permission, in the language each one works in, and
names the customer as each one may see them (BASE-F119).
"""

import datetime as dt
import uuid

from django.conf import settings
from django.db.models import F, Min, Prefetch, QuerySet
from django.db.models.functions import Greatest
from django.template.loader import render_to_string
from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext, Scope
from live.operations import INTERNAL, operation

from apps.chat.models import Attachment, Conversation, Message
from apps.chat.queries.conversations import RECEIVE, REPLY, display_name
from apps.chat.queries.messages import preview
from apps.chat.schemas import NoIn
from base.operations import business_name
from base.permissions import access_for
from base.qr import public_url
from base.queries.people import people_of
from base.queries.profile import language_of
from base.schemas.scheduler import PendingOut

#: How long a customer's message may wait unread before the team is told by email.
WAIT = dt.timedelta(minutes=5)
#: How long a delivery holds a conversation's alert before another one may take it, past the mail server's waits.
LEASE = dt.timedelta(minutes=10)
#: The same unread message told to the same person makes the same email, which a mailbox that gets it twice shows once.
KEYS = uuid.UUID("36337d3a-9f6c-40b4-b115-619cee7ed4f8")
SUBJECT = _("%(customer)s is waiting for an answer in the chat")


def _waiting() -> QuerySet[Conversation]:
    return Conversation.objects.filter(unread_since__isnull=False, team_alerted_at__isnull=True)


def due(now: dt.datetime) -> QuerySet[Conversation]:
    """The conversations whose alert is due at ``now``: unread for 5 minutes and no delivery on it."""
    return _waiting().filter(unread_since__lte=now - WAIT).exclude(alert_claimed_until__gt=now)


def recipients(scope: Scope) -> list[tuple[str, OperationContext]]:
    """Whoever of the business answers the chat and has an email, with what they may do, in their language."""
    found = []
    for person in people_of(scope.key):
        user = person["user"]
        if user is None or not person["email"]:
            continue
        language = language_of(user, scope.key) or settings.LANGUAGE_CODE
        ctx = OperationContext(scope=scope, actor=user, permissions=access_for(user, scope), language=language)
        if ctx.has(REPLY):
            found.append((person["email"], ctx))
    return found


def _first_unread(row: Conversation) -> str:
    """The start of the customer's first unread message, or the names of its files."""
    files = Prefetch("attachments", queryset=Attachment.objects.order_by("id"))
    unread = Message.objects.filter(conversation=row, author=Message.Author.CUSTOMER, created_at__gte=row.unread_since)
    first = unread.order_by("created_at", "id").prefetch_related(files).first()
    if first is None:
        return row.last_message_preview
    return preview(first.text, [file.name for file in first.attachments.all()])


def alert_letters(ctx: OperationContext, row: Conversation) -> list[dict]:
    """One email per person to tell of ``row``, the customer named as each one may see them."""
    said = {
        "business": business_name(ctx.scope),
        "text": _first_unread(row),
        "link": f"{public_url(ctx.scope.key)}chat/conversations?conversation={row.id}",
    }
    letters = []
    for address, person in recipients(ctx.scope):
        customer = display_name(person, row)
        with translation.override(person.language):
            letters.append(
                {
                    "to": address,
                    "subject": str(SUBJECT) % {"customer": customer},
                    "body": render_to_string("chat/team_alert.txt", {**said, "customer": customer}),
                    "key": uuid.uuid5(KEYS, f"{row.id}:{row.unread_since.isoformat()}:{person.actor.get_username()}"),
                }
            )
    return letters


# Not an assistant tool: the scheduler asks it.
@operation("chat.team_alert.next_due", kind="query", permission=RECEIVE, input=NoIn, output=PendingOut, ai=INTERNAL)
def next_due(ctx: OperationContext, data: NoIn) -> dict:
    """When the first email to the team is due (``chat.team_alert.run``); none when nothing waits unread."""
    return _waiting().aggregate(at=Min(Greatest(F("unread_since") + WAIT, "alert_claimed_until")))
