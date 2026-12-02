"""What ERPlora's support answered a person and they have not read yet.

erplora.com keeps the conversation and its files; the business keeps only what its bell and its devices tell: how many
answers are unread and the last of them, until the person reads them.
"""

from django.db import models
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

#: The words of the last answer a notice shows; erplora.com sends no more.
PREVIEW_MAX_LENGTH = 140
AUTHOR_MAX_LENGTH = 150


class SupportUnread(UUIDModel):
    """One row per person who was ever answered. Reading the conversation empties the count and what support wrote."""

    person = models.OneToOneField(
        "base.HubUser",
        on_delete=models.CASCADE,
        related_name="support_unread",
        verbose_name=pgettext_lazy("support chat", "person"),
    )
    count = models.PositiveIntegerField(pgettext_lazy("support chat", "unread answers"), default=0, db_default=0)
    last_message_id = models.UUIDField(pgettext_lazy("support chat", "last answer"), null=True, blank=True)
    last_message_at = models.DateTimeField(pgettext_lazy("support chat", "answered at"), null=True, blank=True)
    author_name = models.CharField(
        pgettext_lazy("support chat", "answered by"), max_length=AUTHOR_MAX_LENGTH, blank=True, db_default=""
    )
    preview = models.CharField(
        pgettext_lazy("support chat", "beginning of the answer"),
        max_length=PREVIEW_MAX_LENGTH,
        blank=True,
        db_default="",
    )
    #: The last answers told, read or not: erplora.com tells one again when it did not hear that it arrived.
    told_ids = models.JSONField(pgettext_lazy("support chat", "answers told"), default=list, blank=True)

    class Meta:
        verbose_name = pgettext_lazy("support chat", "unread support answers")
        verbose_name_plural = pgettext_lazy("support chat", "unread support answers")

    def __str__(self) -> str:
        return f"{self.person_id}: {self.count}"
