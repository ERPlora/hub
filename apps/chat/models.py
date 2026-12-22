"""Chat's models: its settings, and its own conversations with their messages and their files."""

from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower, Now, Trim, Upper
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

ACTOR_MAX_LENGTH = 128
#: SHA-256 in hex: what is kept of a conversation's key.
HASH_LENGTH = 64
PREVIEW_LENGTH = 160


class Settings(UUIDModel):
    """The chat's settings: one row at most; without it, the chat open to customers and the website button hidden."""

    singleton = models.BooleanField(_("single row"), default=True, editable=False)
    is_open = models.BooleanField(_("open to customers"), default=True, db_default=True)
    website_button = models.BooleanField(_("button on the website"), default=False)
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
    """An email's one conversation with the business, started on the chat page with that email."""

    class Status(models.TextChoices):
        OPEN = "open", pgettext_lazy("chat conversation", "Open")
        CLOSED = "closed", pgettext_lazy("chat conversation", "Closed")

    email = models.CharField(_("customer's email"), max_length=254, default="", db_default="")
    customer = models.ForeignKey(
        "customer.Customer",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="chat_conversations",
        verbose_name=_("customer"),
    )
    status = models.CharField(
        _("status"), max_length=10, choices=Status.choices, default=Status.OPEN, db_default=Status.OPEN
    )
    language = models.CharField(_("language"), max_length=8)
    token_hash = models.CharField(_("key hash"), max_length=HASH_LENGTH, unique=True)
    # The browser that started the conversation reads and writes with its provisional key until the email's link opens
    # it or the email writes without a key; empty from then on.
    provisional_hash = models.CharField(
        _("provisional key hash"), max_length=HASH_LENGTH, blank=True, default="", db_default="", db_index=True
    )
    started_at = models.DateTimeField(_("started on"), auto_now_add=True)
    last_message_at = models.DateTimeField(_("last message"), default=timezone.now, db_default=Now())
    last_message_preview = models.CharField(
        _("last message, preview"), max_length=PREVIEW_LENGTH, blank=True, default="", db_default=""
    )
    # The customer's first message nobody of the team has read yet; empty: read.
    unread_since = models.DateTimeField(_("unread since"), null=True, blank=True)
    # The team's answers since the customer's last message, which the team may send 3 of in a row.
    replies_in_a_row = models.PositiveSmallIntegerField(_("answers in a row"), default=0, db_default=0)
    # When the customer stopped the emails of the team's answers; empty: they get them.
    unsubscribed_at = models.DateTimeField(_("emails stopped at"), null=True, blank=True)
    team_alerted_at = models.DateTimeField(_("team alerted at"), null=True, blank=True)
    # The emails to the team about its first unread message that already left, by key: a try again skips them.
    team_alert_keys = models.JSONField(_("emails to the team sent"), blank=True, default=list, db_default=[])
    alert_claimed_until = models.DateTimeField(_("email to the team claimed until"), null=True, blank=True)
    # When the link of the conversation last went to its email, for somebody who wrote with that email and no key.
    link_emailed_at = models.DateTimeField(_("link emailed at"), null=True, blank=True)
    # When a page opened with the link of its emails first confirmed the email; until then an answer's email carries
    # only that the business answered, as anybody may write any email on the chat page.
    email_confirmed_at = models.DateTimeField(_("email confirmed at"), null=True, blank=True)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True, db_default=Now())

    class Meta:
        verbose_name = _("chat conversation")
        verbose_name_plural = _("chat conversations")
        indexes = [models.Index(fields=["-last_message_at"], name="chat_conversation_newest")]
        constraints = [models.UniqueConstraint(Lower(Trim("email")), name="chat_conversation_one_per_email")]

    def __str__(self) -> str:
        return str(self.pk)


class Message(UUIDModel):
    """A message of a conversation: the customer's, or an answer of the team, signed by whoever wrote it."""

    class Author(models.TextChoices):
        CUSTOMER = "customer", pgettext_lazy("chat author", "Customer")
        TEAM = "team", pgettext_lazy("chat author", "Team")

    class EmailStatus(models.TextChoices):
        """Where the email of an answer to the customer is; none for the customer's own messages and the answers the
        customer did not want by email."""

        NONE = "", pgettext_lazy("chat email", "None")
        QUEUED = "queued", pgettext_lazy("chat email", "Waiting")
        SENDING = "sending", pgettext_lazy("chat email", "Being sent")
        SENT = "sent", pgettext_lazy("chat email", "Sent")
        FAILED = "failed", pgettext_lazy("chat email", "Not sent")

    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="messages", verbose_name=_("conversation")
    )
    author = models.CharField(_("author"), max_length=10, choices=Author.choices)
    author_name = models.CharField(_("author's name"), max_length=200, blank=True)
    text = models.TextField(_("text"), blank=True)
    client_key = models.UUIDField(_("sender's key"), unique=True, editable=False)
    created_at = models.DateTimeField(_("sent at"), auto_now_add=True)
    email_status = models.CharField(
        _("email to the customer"), max_length=10, choices=EmailStatus.choices, blank=True, default="", db_default=""
    )
    # When its email is next tried, or when the hold of the delivery that took it ends; empty once it has ended.
    email_due_at = models.DateTimeField(_("email due at"), null=True, blank=True)
    email_tries = models.PositiveSmallIntegerField(_("email tries"), default=0, db_default=0)

    class Meta:
        verbose_name = _("chat message")
        verbose_name_plural = _("chat messages")
        indexes = [
            models.Index(fields=["conversation", "-created_at"], name="chat_message_newest"),
            models.Index(fields=["email_due_at"], condition=Q(email_due_at__isnull=False), name="chat_message_email_due"),
        ]

    def __str__(self) -> str:
        return str(self.pk)


class BlockedEmail(UUIDModel):
    """An email the team blocked from one of its conversations: none of its conversations, and nobody who gives it,
    whatever its capitals, writes on the chat page any more."""

    email = models.CharField(_("email"), max_length=254)
    blocked_at = models.DateTimeField(_("blocked at"), auto_now_add=True)
    blocked_by = models.CharField(_("blocked by"), max_length=ACTOR_MAX_LENGTH, blank=True)

    class Meta:
        verbose_name = _("blocked email")
        verbose_name_plural = _("blocked emails")
        constraints = [models.UniqueConstraint(Upper("email"), name="chat_blocked_email_once")]

    def __str__(self) -> str:
        return str(self.pk)


class Attachment(UUIDModel):
    """A photo or a file of a message, kept in the business's file store at ``file_key``."""

    message = models.ForeignKey(Message, on_delete=models.CASCADE, related_name="attachments", verbose_name=_("message"))
    name = models.CharField(_("name"), max_length=255)
    content_type = models.CharField(_("type"), max_length=255)
    size = models.PositiveBigIntegerField(_("size"))
    file_key = models.CharField(_("file"), max_length=255, editable=False)

    class Meta:
        verbose_name = _("chat file")
        verbose_name_plural = _("chat files")

    def __str__(self) -> str:
        return self.name
