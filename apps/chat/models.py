"""Chat's models: which inbox account the chat uses, and the key of each chat conversation.

Everything else of a conversation (who the customer is, every message, every file) is the Email inbox's: Chat keeps
no address, no password and no message of its own.
"""

from django.db import models
from django.db.models import Q
from django.utils.translation import gettext_lazy as _
from live.models import UUIDModel

ACTOR_MAX_LENGTH = 128
#: SHA-256 in hex: what is kept of a conversation's key.
HASH_LENGTH = 64


class Settings(UUIDModel):
    """The chat's settings: one row at most; without it, no account (the page closed) and the website button shown."""

    singleton = models.BooleanField(_("single row"), default=True, editable=False)
    # The inbox deletes an account it disconnects: the chat is left without one, closed to customers.
    account = models.ForeignKey(
        "email_inbox.Account",
        verbose_name=_("chat account"),
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    website_button = models.BooleanField(_("button on the website"), default=True)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)
    updated_by = models.CharField(_("updated by"), max_length=ACTOR_MAX_LENGTH, blank=True)

    class Meta:
        verbose_name = _("chat settings")
        verbose_name_plural = _("chat settings")
        constraints = [
            models.UniqueConstraint(fields=["singleton"], name="chat_settings_single_row"),
            models.CheckConstraint(condition=Q(singleton=True), name="chat_settings_singleton"),
        ]

    def __str__(self) -> str:
        return str(_("Chat settings"))


class Conversation(UUIDModel):
    """A conversation started on the chat page: its inbox conversation and the hash of the key its visitor holds."""

    # What the inbox deletes (an account disconnected, a customer's data erased) takes the key with it.
    inbox_conversation = models.OneToOneField(
        "email_inbox.Conversation",
        verbose_name=_("inbox conversation"),
        on_delete=models.CASCADE,
        related_name="chat",
    )
    token_hash = models.CharField(_("key hash"), max_length=HASH_LENGTH, unique=True)
    language = models.CharField(_("language"), max_length=8)
    started_at = models.DateTimeField(_("started on"), auto_now_add=True)

    class Meta:
        verbose_name = _("chat conversation")
        verbose_name_plural = _("chat conversations")

    def __str__(self) -> str:
        return str(self.pk)
