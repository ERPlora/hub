"""The email inbox: the business's shared mailboxes, read and answered from the Hub (WORKBOOK.md).

The mail stays on its server: the Hub reads the inbox and the sent folder of every account the business connected,
and sends through the account's own server.
"""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.meta import Category, LiveAppConfig, Nav


class EmailInboxConfig(LiveAppConfig):
    name = "apps.email_inbox"
    label = "email_inbox"
    kind = "app"
    verbose_name = _("Email inbox")
    icon = "ion:mail-outline"
    category = Category.ORGANIZATION
    premium = False
    # The public store's texts, which register_apps writes to shared.app.
    summary = _("Your shared mailboxes in the Hub: read, answer, assign and close every email thread as a team.")
    description = _(
        "Email inbox brings your business's shared addresses (bookings@, info@, orders@…) into the Hub: your team "
        "reads and answers them without sharing the mailbox's password. Every thread is a conversation that is "
        "assigned to someone, marked open, pending or closed and carries internal notes, with what matters kept apart "
        "from newsletters and notices. The mail stays on its server."
    )
    verticals = []
    requires = ["customer"]
    default_auto_field = "django.db.models.BigAutoField"
    # Not declared on purpose: ``email_inbox.receive``, which only the system context holds (reading the mailboxes,
    # the deliveries and the reactions to Customers).
    permissions = {
        "email_inbox.view": _("Read the conversations of the accounts one has access to"),
        "email_inbox.reply": _("Answer, write emails, add notes and take a free conversation"),
        "email_inbox.assign": _("Assign conversations to others and take them from others"),
        "email_inbox.configure": _("Connect, correct and disconnect accounts and decide who sees them"),
    }
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included).
    role_permissions = {
        "hub_owner": ["email_inbox.*"],
        "hub_admin": ["email_inbox.*"],
        "hub_manager": ["email_inbox.view", "email_inbox.reply", "email_inbox.assign"],
        "hub_employee": ["email_inbox.view", "email_inbox.reply"],
    }
    # Hands to the accounts' servers again what a stopped worker or a silent server left; it runs only when something
    # waits (``pending``), so it never wakes a business that has nothing to send.
    scheduled_tasks = [
        {
            "name": "resume_deliveries",
            "operation": "email_inbox.delivery.resume",
            "cron": "*/5 * * * *",
            "catch_up": "collapse",
            "pending": "email_inbox.delivery.next_resume",
        }
    ]
    # Positional (id, label, icon, path): scripts/app-icons.mjs reads every line starting with `icon =` as the
    # module's own icon.
    navigation = [
        Nav(
            "inbox", pgettext_lazy("email menu", "Inbox"), "ion:mail-outline", "/email_inbox/inbox",
            permission="email_inbox.view",
        ),
        Nav(
            "settings",
            pgettext_lazy("email menu", "Settings"),
            "ion:settings-outline",
            "/email_inbox/settings",
            permission="email_inbox.configure",
        ),
    ]

    def mail_senders(self, ctx) -> list[tuple[str, str]]:
        """The business's mail (``base.business_mail``) asks which addresses the person behind ``ctx`` may send an invoice
        or a quote from (EMAIL_INBOX-F20): the accounts they write from, each with why nothing leaves it now (its
        password, rejected) or empty."""
        from apps.email_inbox.services import sending  # the models are not loaded yet when this module is

        return sending.senders_of(ctx)

    def mail_send(self, ctx, address: str, letter) -> None:
        """The business's mail hands over a letter to leave from the account ``address`` as the person behind ``ctx``:
        a new email of that account, whose conversation gets the customer's reply (EMAIL_INBOX-F20)."""
        from apps.email_inbox.services import sending  # the models are not loaded yet when this module is

        sending.send_letter(ctx, address, letter)
