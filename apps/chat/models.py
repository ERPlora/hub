"""Chat's models: its settings, and its own conversations with their messages, their files and the devices of the
customers that hold them."""

from django.db import models
from django.db.models import Q
from django.db.models.functions import Now
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

ACTOR_MAX_LENGTH = 128
#: SHA-256 in hex: what is kept of a conversation's key and of a device's.
HASH_LENGTH = 64
PREVIEW_LENGTH = 160


class Settings(UUIDModel):
    """The chat's settings: one row at most; without it, the chat open to customers and the website button shown."""

    singleton = models.BooleanField(_("single row"), default=True, editable=False)
    is_open = models.BooleanField(_("open to customers"), default=True, db_default=True)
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
    """A customer's conversation with the business, started on the chat page with their email."""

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
    started_at = models.DateTimeField(_("started on"), auto_now_add=True)
    last_message_at = models.DateTimeField(_("last message"), default=timezone.now, db_default=Now())
    last_message_preview = models.CharField(
        _("last message, preview"), max_length=PREVIEW_LENGTH, blank=True, default="", db_default=""
    )
    # The customer's first message nobody of the team has read yet; empty: read.
    unread_since = models.DateTimeField(_("unread since"), null=True, blank=True)
    # Up to which answer of the team the chat page showed in sight, and up to which one an email carried.
    customer_seen_at = models.DateTimeField(_("seen by the customer until"), null=True, blank=True)
    customer_emailed_until = models.DateTimeField(_("emailed to the customer until"), null=True, blank=True)
    team_alerted_at = models.DateTimeField(_("team alerted at"), null=True, blank=True)
    email_claimed_until = models.DateTimeField(_("email to the customer claimed until"), null=True, blank=True)
    alert_claimed_until = models.DateTimeField(_("email to the team claimed until"), null=True, blank=True)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True, db_default=Now())

    class Meta:
        verbose_name = _("chat conversation")
        verbose_name_plural = _("chat conversations")
        indexes = [models.Index(fields=["-last_message_at"], name="chat_conversation_newest")]

    def __str__(self) -> str:
        return str(self.pk)


class Message(UUIDModel):
    """A message of a conversation: the customer's, or an answer of the team, signed by whoever wrote it."""

    class Author(models.TextChoices):
        CUSTOMER = "customer", pgettext_lazy("chat author", "Customer")
        TEAM = "team", pgettext_lazy("chat author", "Team")

    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="messages", verbose_name=_("conversation")
    )
    author = models.CharField(_("author"), max_length=10, choices=Author.choices)
    author_name = models.CharField(_("author's name"), max_length=200, blank=True)
    text = models.TextField(_("text"), blank=True)
    client_key = models.UUIDField(_("sender's key"), unique=True, editable=False)
    created_at = models.DateTimeField(_("sent at"), auto_now_add=True)

    class Meta:
        verbose_name = _("chat message")
        verbose_name_plural = _("chat messages")
        indexes = [models.Index(fields=["conversation", "-created_at"], name="chat_message_newest")]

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


class Device(UUIDModel):
    """A customer's browser, which the chat page remembers by a cookie: only the hash of its key is kept."""

    key_hash = models.CharField(_("key hash"), max_length=HASH_LENGTH, unique=True)
    created_at = models.DateTimeField(_("created at"), auto_now_add=True)

    class Meta:
        verbose_name = _("chat device")
        verbose_name_plural = _("chat devices")

    def __str__(self) -> str:
        return str(self.pk)


class DeviceConversation(UUIDModel):
    """A conversation a device started, or opened with the link of an email: the only ones it sees."""

    device = models.ForeignKey(Device, on_delete=models.CASCADE, related_name="held", verbose_name=_("device"))
    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="devices", verbose_name=_("conversation")
    )
    created_at = models.DateTimeField(_("created at"), auto_now_add=True)

    class Meta:
        verbose_name = _("chat device's conversation")
        verbose_name_plural = _("chat devices' conversations")
        constraints = [
            models.UniqueConstraint(fields=["device", "conversation"], name="chat_device_conversation_once"),
        ]

    def __str__(self) -> str:
        return str(self.pk)
