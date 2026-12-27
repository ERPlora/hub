"""What the shared inboxes (WhatsApp and email) keep the same way: who gave a conversation to its person and when, which
``base.services.assignees.give`` writes and ``base.inbox_notices`` reads, and the team's internal notes."""

from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.models import UUIDModel

from base.attempts import Attempted


class Assignment(models.Model):
    """A person is told of a conversation somebody else gave them, never of one they took: who gave it and when."""

    assigned_by = models.ForeignKey(
        "base.HubUser",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        db_column="assigned_by_hub_user_id",
        verbose_name=_("assigned by"),
    )
    assigned_at = models.DateTimeField(_("assigned at"), null=True, blank=True)

    class Meta:
        abstract = True


class InternalNote(Attempted, UUIDModel):
    """An internal note on a conversation: the team sees it, the other side never. Each inbox adds its ``conversation``."""

    text = models.TextField(_("text"))
    author = models.ForeignKey(
        "base.HubUser",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        db_column="author_hub_user_id",
        verbose_name=_("author"),
    )
    # The author's name when it was written: the note keeps it if the person leaves.
    author_name = models.CharField(_("author name"), max_length=200, blank=True)
    created_at = models.DateTimeField(_("created at"), default=timezone.now)

    class Meta:
        abstract = True
        verbose_name = _("note")
        verbose_name_plural = _("notes")
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return self.text[:60]
