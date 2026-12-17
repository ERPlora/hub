"""Whether the team blocked an email (CHAT-F22), compared without minding capitals, as the chat compares emails
everywhere: a blocked email's conversations, and whoever gives it, no longer write on the chat page."""

from django.db.models import Exists, OuterRef, QuerySet
from django.utils.translation import gettext_lazy as _

from apps.chat.models import BlockedEmail

CANNOT_WRITE = _("You cannot write in this chat.")
BLOCKED_CODE = "chat.blocked"


def blocks_of(email: str) -> QuerySet:
    return BlockedEmail.objects.filter(email__iexact=email.strip())


def is_blocked(email: str) -> bool:
    return bool(email.strip()) and blocks_of(email).exists()


def with_blocked(rows: QuerySet) -> QuerySet:
    """The conversations ``rows``, each with ``blocked``: whether its email is blocked."""
    return rows.annotate(blocked=Exists(BlockedEmail.objects.filter(email__iexact=OuterRef("email"))))
