"""An email being written in the Hub: kept as its author leaves it, never in the mailbox's drafts folder."""

from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

from .accounts import Account
from .conversations import Conversation, Message


class Draft(UUIDModel):
    """A reply in a conversation, or a new email of an account (no conversation), as its author is writing it."""

    class Status(models.TextChoices):
        DRAFT = "draft", pgettext_lazy("email draft", "Draft")
        # Sent, and leaving at ``send_at`` unless its author takes it back before.
        SENDING = "sending", pgettext_lazy("email draft", "On its way")
        # Scheduled by its author to leave at ``send_at``, a time to come.
        SCHEDULED = "scheduled", pgettext_lazy("email draft", "Scheduled")
        # Scheduled, and it could not leave at its time: why, in ``error_message``.
        FAILED = "failed", pgettext_lazy("email draft", "Not sent")
        # Scheduled, and its email (which took its id) is in the sending queue: in no list, kept until the server takes
        # that email, or «Not sent» again if the server does not.
        HANDED = "handed", pgettext_lazy("email draft", "Handed to the server")

    account = models.ForeignKey(Account, on_delete=models.CASCADE, related_name="drafts", verbose_name=_("account"))
    conversation = models.ForeignKey(
        Conversation,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="drafts",
        verbose_name=_("conversation"),
    )
    # The email a reply answers, as it was when the reply was started.
    answers = models.ForeignKey(
        Message,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        verbose_name=_("answers"),
    )
    author = models.ForeignKey(
        "base.HubUser",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        db_column="author_hub_user_id",
        verbose_name=_("author"),
    )
    # Lists of {"address", "name"}, as typed: checked when it is sent.
    to = models.JSONField(pgettext_lazy("email", "to"), default=list, blank=True)
    cc = models.JSONField(_("cc"), default=list, blank=True)
    bcc = models.JSONField(_("bcc"), default=list, blank=True, db_default=[])
    # A forward never leaves without the email it forwards, also once that email has left the inbox.
    forward = models.BooleanField(_("forward"), default=False, db_default=False)
    # A reply to all: what the composer says it is, as its Cc says.
    reply_all = models.BooleanField(_("reply to all"), default=False, db_default=False)
    # The email a forward forwards, quoted below its text when it leaves.
    forward_of = models.ForeignKey(
        Message,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        verbose_name=_("forwarded email"),
    )
    # The ids of that email's files that go with it, brought from its mailbox when it leaves.
    forward_files = models.JSONField(_("forwarded files"), default=list, blank=True, db_default=[])
    subject = models.CharField(_("subject"), max_length=500, blank=True)
    text = models.TextField(_("text"), blank=True)
    status = models.CharField(_("status"), max_length=10, choices=Status.choices, default=Status.DRAFT)
    send_at = models.DateTimeField(_("leaves at"), null=True, blank=True)
    # The key of its email: the same however many times it is asked to leave.
    send_key = models.UUIDField(_("send key"), unique=True)
    # Raised by each change: a save based on an older one is refused, never written over it.
    version = models.PositiveIntegerField(_("version"), default=1)
    # Why it came back from its way without leaving, or why a scheduled one was not sent, for its author; emptied by the
    # next change.
    error_message = models.CharField(_("why it did not leave"), max_length=500, blank=True)
    # The language of whoever sent it: what leaves later (the quote's line) is written in it.
    language = models.CharField(_("language"), max_length=10, blank=True)
    saved_at = models.DateTimeField(_("saved at"), default=timezone.now)
    created_at = models.DateTimeField(_("created at"), auto_now_add=True)

    class Meta:
        verbose_name = _("draft")
        verbose_name_plural = _("drafts")
        ordering = ["-saved_at", "-id"]
        # One reply at a time in a conversation, being written or on its way: «Undo» always finds its place free. What
        # is scheduled for later does not count, as in Gmail: the conversation goes on being answered.
        constraints = [
            models.UniqueConstraint(
                fields=["conversation"],
                condition=models.Q(status__in=["draft", "sending"]),
                name="email_inbox_draft_one_per_conversation",
            ),
        ]
        indexes = [
            models.Index(fields=["status", "send_at"], name="email_draft_due_idx"),
            models.Index(fields=["author", "-saved_at"], name="email_draft_author_idx"),
        ]

    def __str__(self) -> str:
        return self.subject or str(self.send_key)


#: The states of the one reply a conversation holds at a time: being written, or on its way with «Undo».
ACTIVE = (Draft.Status.DRAFT, Draft.Status.SENDING)
#: The states of what is scheduled: still to leave at its time, or «Not sent» when it could not.
LATER = (Draft.Status.SCHEDULED, Draft.Status.FAILED)
