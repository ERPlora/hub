"""A connected mailbox: how to reach its server, its sealed password, how its reading goes, who of the team sees it,
where each of its folders was left and what was chosen for its senders."""

from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel


class Security(models.TextChoices):
    SSL = "ssl", "SSL/TLS"
    STARTTLS = "starttls", "STARTTLS"


class View(models.TextChoices):
    """Where a conversation is shown: what matters, or newsletters and notices."""

    IMPORTANT = "important", pgettext_lazy("email view", "Important")
    OTHER = "other", pgettext_lazy("email view", "Other")


class Account(UUIDModel):
    """One mailbox of the business: read over IMAP and sent from over SMTP, or, a Microsoft one, both through Microsoft
    Graph with the grant its sign-in left."""

    class Transport(models.TextChoices):
        IMAP = "imap", pgettext_lazy("email account", "IMAP and SMTP")
        GRAPH = "graph", pgettext_lazy("email account", "Microsoft")

    class Status(models.TextChoices):
        CONNECTED = "connected", pgettext_lazy("email account", "Connected")
        IMPORTING = "importing", pgettext_lazy("email account", "Reading the last 30 days…")
        PASSWORD_REJECTED = "password_rejected", pgettext_lazy("email account", "Check the password")
        UNREACHABLE = "unreachable", pgettext_lazy("email account", "The server does not answer")

    address = models.EmailField(_("address"), max_length=254)
    transport = models.CharField(
        _("reached through"), max_length=10, choices=Transport.choices, default=Transport.IMAP, db_default=Transport.IMAP
    )
    # The server fields are empty in a Microsoft account.
    imap_host = models.CharField(_("incoming server"), max_length=255, blank=True)
    imap_port = models.PositiveIntegerField(_("incoming port"), null=True, blank=True)
    imap_security = models.CharField(_("incoming security"), max_length=10, choices=Security.choices, blank=True)
    imap_username = models.CharField(_("incoming user"), max_length=254, blank=True)
    smtp_host = models.CharField(_("outgoing server"), max_length=255, blank=True)
    smtp_port = models.PositiveIntegerField(_("outgoing port"), null=True, blank=True)
    smtp_security = models.CharField(_("outgoing security"), max_length=10, choices=Security.choices, blank=True)
    smtp_username = models.CharField(_("outgoing user"), max_length=254, blank=True)
    # The password sealed with Fernet (FLOW_SECRETS_KEY): no output, event, log nor admin page shows it.
    password_token = models.TextField(_("sealed password"), editable=False)
    # A Microsoft account's grant (msal's token cache, serialized), sealed like the password and as unseen.
    grant_token = models.TextField(_("sealed Microsoft grant"), editable=False, blank=True, default="", db_default="")
    # Who signed in with Microsoft: the mailbox is theirs, or a shared one they have access to.
    signed_in_as = models.CharField(_("signed in as"), max_length=254, blank=True, default="", db_default="")
    status = models.CharField(_("status"), max_length=20, choices=Status.choices, default=Status.IMPORTING)
    # What the server said at the last failure, as it said it.
    status_message = models.CharField(_("server's answer"), max_length=500, blank=True)
    # Gmail keeps by itself a copy of what is sent: nothing is appended to its sent folder.
    is_gmail = models.BooleanField(_("Gmail"), default=False)
    # The account the business's chat uses: it goes first in the inbox.
    is_chat = models.BooleanField(_("chat's account"), default=False)
    connected_by = models.ForeignKey(
        "base.HubUser",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        db_column="connected_by_hub_user_id",
        verbose_name=_("connected by"),
    )
    connected_at = models.DateTimeField(_("connected at"), default=timezone.now)
    # When the next reading is due; none while the password waits to be corrected.
    sync_due_at = models.DateTimeField(_("next reading"), null=True, blank=True)
    # A reading on its way holds the account until then: another one does not start meanwhile.
    sync_claimed_until = models.DateTimeField(_("reading until"), null=True, blank=True)
    synced_at = models.DateTimeField(_("last reading"), null=True, blank=True)
    failed_at = models.DateTimeField(_("last failed reading"), null=True, blank=True)
    # Since when its server has not answered: past an hour, the inbox says so.
    unreachable_since = models.DateTimeField(_("unreachable since"), null=True, blank=True)
    created_at = models.DateTimeField(_("created at"), auto_now_add=True)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)

    class Meta:
        verbose_name = _("email account")
        verbose_name_plural = _("email accounts")
        ordering = ["-is_chat", "connected_at", "id"]
        constraints = [
            models.UniqueConstraint(Lower("address"), name="email_inbox_account_address_unique"),
            models.UniqueConstraint(fields=["is_chat"], condition=Q(is_chat=True), name="email_inbox_account_one_chat"),
        ]

    def __str__(self) -> str:
        return self.address

    def __repr__(self) -> str:
        return f"<Account {self.address}>"


class Folder(UUIDModel):
    """Where the reading of one folder of an account was left: its name on the server, its UIDVALIDITY and the last
    UID read; through Graph, the link of its changes."""

    class Role(models.TextChoices):
        INBOX = "inbox", pgettext_lazy("email folder", "Inbox")
        SENT = "sent", pgettext_lazy("email folder", "Sent")

    account = models.ForeignKey(Account, on_delete=models.CASCADE, related_name="folders", verbose_name=_("account"))
    role = models.CharField(_("folder"), max_length=10, choices=Role.choices)
    name = models.CharField(_("name on the server"), max_length=255)
    uidvalidity = models.BigIntegerField(_("UIDVALIDITY"), null=True, blank=True)
    last_uid = models.BigIntegerField(_("last UID read"), default=0)
    delta_link = models.TextField(_("link of its changes"), blank=True, default="", db_default="")

    class Meta:
        verbose_name = _("folder")
        verbose_name_plural = _("folders")
        ordering = ["account", "role", "id"]
        constraints = [models.UniqueConstraint(fields=["account", "role"], name="email_inbox_folder_role_unique")]

    def __str__(self) -> str:
        return f"{self.account} · {self.name}"


class AccountAccess(UUIDModel):
    """One person of the team who sees an account; whoever connected it always has theirs."""

    account = models.ForeignKey(Account, on_delete=models.CASCADE, related_name="access", verbose_name=_("account"))
    person = models.ForeignKey(
        "base.HubUser",
        on_delete=models.CASCADE,
        related_name="email_accounts",
        db_column="hub_user_id",
        verbose_name=_("person"),
    )
    granted_at = models.DateTimeField(_("granted at"), default=timezone.now)

    class Meta:
        verbose_name = _("access to an account")
        verbose_name_plural = _("access to the accounts")
        ordering = ["account", "granted_at", "id"]
        constraints = [models.UniqueConstraint(fields=["account", "person"], name="email_inbox_access_unique")]

    def __str__(self) -> str:
        return f"{self.account} · {self.person_id}"


class SenderRule(UUIDModel):
    """The view chosen for good for a sender's emails in an account («Always this sender's»)."""

    account = models.ForeignKey(
        Account, on_delete=models.CASCADE, related_name="sender_rules", verbose_name=_("account")
    )
    # The sender's address, lowercased.
    sender = models.CharField(_("sender"), max_length=254)
    view = models.CharField(_("view"), max_length=10, choices=View.choices)
    created_by = models.ForeignKey(
        "base.HubUser",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        db_column="created_by_hub_user_id",
        verbose_name=_("chosen by"),
    )
    created_at = models.DateTimeField(_("created at"), default=timezone.now)

    class Meta:
        verbose_name = _("sender's view")
        verbose_name_plural = _("senders' views")
        ordering = ["account", "sender", "id"]
        constraints = [models.UniqueConstraint(fields=["account", "sender"], name="email_inbox_sender_rule_unique")]

    def __str__(self) -> str:
        return f"{self.sender} → {self.view}"
