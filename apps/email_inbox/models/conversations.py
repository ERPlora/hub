"""A thread of emails with someone outside the business, its emails as the mailbox has them or as the Hub sent them,
the files of an email still to send and the team's internal notes."""

from django.db import models
from django.db.models import Q
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

from apps.customer.search import normalize

from .accounts import Account, View


def name_key(text: str) -> str:
    """A name as people say it (by voice too): lowercased, without accents, emoji or punctuation, single spaces
    («  Ána  López 🌸 » → «ana lopez»)."""
    plain = normalize(text)
    kept = "".join(char if char.isalnum() or char.isspace() else " " for char in plain)
    return " ".join(kept.split())


class Conversation(UUIDModel):
    """One email thread of an account with the other side."""

    class Status(models.TextChoices):
        OPEN = "open", pgettext_lazy("email conversation", "Open")
        PENDING = "pending", pgettext_lazy("email conversation", "Pending")
        CLOSED = "closed", pgettext_lazy("email conversation", "Closed")

    class Channel(models.TextChoices):
        EMAIL = "email", pgettext_lazy("email conversation", "Email")
        CHAT = "chat", pgettext_lazy("email conversation", "Chat")

    account = models.ForeignKey(
        Account, on_delete=models.CASCADE, related_name="conversations", verbose_name=_("account")
    )
    # The other side: Reply-To of the email that started it if it brings one, else From; To in an email written here.
    contact_address = models.CharField(_("address"), max_length=254, blank=True)
    contact_name = models.CharField(_("name"), max_length=200, blank=True)
    # The address lowercased: what a customer card and a sender's view are matched by.
    contact_key = models.CharField(_("address, matched"), max_length=254, blank=True, editable=False)
    # ``contact_name`` as people say it (``name_key``): what a search and a reference by voice compare to.
    contact_search = models.CharField(_("name, searchable"), max_length=200, blank=True, editable=False)
    subject = models.CharField(_("subject"), max_length=500, blank=True)
    customer = models.ForeignKey(
        "customer.Customer",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="email_conversations",
        verbose_name=_("customer"),
    )
    assigned_to = models.ForeignKey(
        "base.HubUser",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="email_conversations",
        db_column="assigned_to_hub_user_id",
        verbose_name=_("assigned to"),
    )
    # Who assigned it and when: a person is told of a conversation somebody else gave them, never of one they took.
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
    status = models.CharField(_("status"), max_length=10, choices=Status.choices, default=Status.OPEN)
    view = models.CharField(_("view"), max_length=10, choices=View.choices, default=View.IMPORTANT)
    # A conversation the business's chat started carries the chat's mark.
    channel = models.CharField(_("channel"), max_length=10, choices=Channel.choices, default=Channel.EMAIL)
    unread_count = models.PositiveIntegerField(_("unread"), default=0)
    has_attachments = models.BooleanField(_("attachments"), default=False)
    last_message_at = models.DateTimeField(_("last email"), null=True, blank=True)
    last_message_subject = models.CharField(_("last email's subject"), max_length=500, blank=True)
    last_message_preview = models.CharField(_("last email's text"), max_length=160, blank=True)
    # Whose the last email is (inbound or outbound): an open conversation whose last email is inbound waits for a reply.
    last_message_direction = models.CharField(_("last email's direction"), max_length=10, blank=True)
    last_inbound_at = models.DateTimeField(_("other side's last email"), null=True, blank=True)
    # When the Hub kept that email: a mailbox is read every few minutes, so its own date may come before an assignment
    # made meanwhile. Empty for what was kept before it was written down, which goes by the email's date.
    last_inbound_stored_at = models.DateTimeField(_("other side's last email kept"), null=True, blank=True)
    # Plain text that every reply sent from the Hub in this conversation carries at its end, never kept in the reply's
    # own text: the business's chat gives its visitor's link to go on in the chat.
    reply_footer = models.TextField(_("reply footer"), blank=True)
    created_at = models.DateTimeField(_("created at"), auto_now_add=True)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)

    class Meta:
        verbose_name = _("conversation")
        verbose_name_plural = _("conversations")
        ordering = ["-last_message_at", "-id"]
        indexes = [
            models.Index(fields=["account", "view", "-last_message_at"], name="email_conv_account_view_idx"),
            models.Index(fields=["contact_key"], name="email_conv_contact_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.contact_name} <{self.contact_address}>" if self.contact_name else self.contact_address

    def save(self, *args, **kwargs):
        self.contact_key = self.contact_address.strip().lower()
        self.contact_search = name_key(self.contact_name)
        update_fields = kwargs.get("update_fields")
        if update_fields is not None:
            changed = set(update_fields)
            if "contact_address" in changed:
                changed.add("contact_key")
            if "contact_name" in changed:
                changed.add("contact_search")
            kwargs["update_fields"] = changed
        super().save(*args, **kwargs)


class Message(UUIDModel):
    """One email of a conversation, as the mailbox has it or as the Hub sent it."""

    class Direction(models.TextChoices):
        INBOUND = "inbound", pgettext_lazy("email", "From the other side")
        OUTBOUND = "outbound", pgettext_lazy("email", "From the business")

    class Origin(models.TextChoices):
        # Read from the mailbox: the other side's, or one sent from another mail program.
        MAILBOX = "mailbox", pgettext_lazy("email", "Mailbox")
        HUB = "hub", pgettext_lazy("email", "Hub")
        # Written by the business's chat on behalf of its visitor.
        CHAT = "chat", pgettext_lazy("email", "Chat")

    class Status(models.TextChoices):
        RECEIVED = "received", pgettext_lazy("email", "Received")
        QUEUED = "queued", pgettext_lazy("email", "Sending…")
        SENDING = "sending", pgettext_lazy("email", "Sending…")
        SENT = "sent", pgettext_lazy("email", "Sent")
        FAILED = "failed", pgettext_lazy("email", "Not sent")

    account = models.ForeignKey(Account, on_delete=models.CASCADE, related_name="messages", verbose_name=_("account"))
    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="messages", verbose_name=_("conversation")
    )
    direction = models.CharField(
        pgettext_lazy("email", "direction"), max_length=10, choices=Direction.choices, default=Direction.INBOUND
    )
    origin = models.CharField(_("origin"), max_length=10, choices=Origin.choices, default=Origin.MAILBOX)
    status = models.CharField(_("status"), max_length=10, choices=Status.choices, default=Status.RECEIVED)
    # The Message-ID header without its angle brackets; an email sent from the Hub has the one the Hub gave it.
    message_id = models.CharField(_("Message-ID"), max_length=500)
    in_reply_to = models.CharField(_("In-Reply-To"), max_length=500, blank=True)
    # The References header: message ids separated by a space.
    references = models.TextField(_("References"), blank=True)
    # Where it is on the server, once read there: its folder, UIDVALIDITY and UID.
    folder = models.CharField(_("folder"), max_length=10, blank=True)
    uidvalidity = models.BigIntegerField(_("UIDVALIDITY"), null=True, blank=True)
    uid = models.BigIntegerField(_("UID"), null=True, blank=True)
    # Its id at Microsoft (immutable), for one read through Graph.
    remote_id = models.CharField(_("id at Microsoft"), max_length=500, blank=True, default="", db_default="")
    from_address = models.CharField(pgettext_lazy("email", "from"), max_length=254, blank=True)
    from_name = models.CharField(_("from (name)"), max_length=200, blank=True)
    # Lists of {"address", "name"}.
    to = models.JSONField(pgettext_lazy("email", "to"), default=list, blank=True)
    cc = models.JSONField(_("cc"), default=list, blank=True)
    reply_to = models.JSONField(_("reply to"), default=list, blank=True)
    subject = models.CharField(_("subject"), max_length=500, blank=True)
    sent_at = models.DateTimeField(_("date"))
    # The text without what it quotes, which is kept apart to fold it.
    text = models.TextField(_("text"), blank=True)
    quoted = models.TextField(_("quoted text"), blank=True)
    # The email's formatting, sanitized: nothing active and no image from outside.
    html = models.TextField(_("formatted text"), blank=True)
    # Each file: {"id", "name", "content_type", "size", "content_id", "part"}; never its content. ``id`` is the
    # Hub's own and stays; ``part`` is where it is in the mailbox's copy, once read there.
    attachments = models.JSONField(_("attachments"), default=list, blank=True)
    # The headers that decided its view, as they came.
    headers = models.JSONField(_("headers"), default=dict, blank=True)
    # It could not be read whole: kept with what could be.
    incomplete = models.BooleanField(_("read in part"), default=False)
    sent_by = models.ForeignKey(
        "base.HubUser",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        db_column="sent_by_hub_user_id",
        verbose_name=_("sent by"),
    )
    # Who sent it from the Hub when it was sent: kept if the person leaves.
    sent_by_name = models.CharField(_("sent by (name)"), max_length=200, blank=True)
    # The key of a send from the Hub: retrying it never sends it twice.
    send_key = models.UUIDField(_("send key"), null=True, blank=True)
    attempts = models.PositiveSmallIntegerField(_("attempts"), default=0)
    next_attempt_at = models.DateTimeField(_("next attempt"), null=True, blank=True)
    # A delivery on its way holds the email until then.
    claimed_until = models.DateTimeField(_("delivery until"), null=True, blank=True)
    error_code = models.CharField(_("error code"), max_length=64, blank=True)
    error_message = models.CharField(_("server's answer"), max_length=500, blank=True)
    # Its copy is in the mailbox's sent folder (Gmail keeps it by itself).
    in_sent_folder = models.BooleanField(_("in the sent folder"), default=False)
    created_at = models.DateTimeField(_("created at"), auto_now_add=True)

    class Meta:
        verbose_name = pgettext_lazy("email message", "email")
        verbose_name_plural = _("emails")
        ordering = ["-sent_at", "-id"]
        constraints = [
            models.UniqueConstraint(fields=["account", "message_id"], name="email_inbox_message_id_unique"),
            models.UniqueConstraint(
                fields=["send_key"], condition=Q(send_key__isnull=False), name="email_inbox_message_send_key_unique"
            ),
        ]
        indexes = [
            models.Index(fields=["conversation", "-sent_at"], name="email_msg_conv_idx"),
            models.Index(fields=["status", "next_attempt_at"], name="email_msg_delivery_idx"),
            models.Index(fields=["account", "remote_id"], condition=~Q(remote_id=""), name="email_msg_remote_idx"),
        ]

    def __str__(self) -> str:
        return self.message_id


class OutgoingFile(UUIDModel):
    """A file attached to an email written in the Hub, kept until the mailbox has the email that carries it."""

    account = models.ForeignKey(Account, on_delete=models.CASCADE, related_name="+", verbose_name=_("account"))
    message = models.ForeignKey(
        Message,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="outgoing_files",
        verbose_name=pgettext_lazy("email message", "email"),
    )
    uploaded_by = models.ForeignKey(
        "base.HubUser",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        db_column="uploaded_by_hub_user_id",
        verbose_name=_("attached by"),
    )
    name = models.CharField(_("name"), max_length=255)
    content_type = models.CharField(_("type"), max_length=255)
    size = models.PositiveIntegerField(_("size"))
    content = models.BinaryField(_("content"))
    created_at = models.DateTimeField(_("created at"), default=timezone.now)

    class Meta:
        verbose_name = _("file to send")
        verbose_name_plural = _("files to send")
        ordering = ["created_at", "id"]

    def __str__(self) -> str:
        return self.name


class Note(UUIDModel):
    """An internal note on a conversation: the team sees it, the other side never."""

    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="notes", verbose_name=_("conversation")
    )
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
        verbose_name = _("note")
        verbose_name_plural = _("notes")
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return self.text[:60]
