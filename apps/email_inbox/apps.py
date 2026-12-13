"""The email inbox: the business's shared mailboxes, read and answered from the Hub (WORKBOOK.md).

The mail stays on its server: the Hub reads the inbox and the sent folder of every account the business connected,
and sends through the account's own server.
"""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy, pgettext_lazy
from live.meta import BellCounter, Category, LiveAppConfig, Nav

from apps.email_inbox.events import ACCOUNT_CONNECTED, ACCOUNT_DISCONNECTED, ACCOUNT_SYNCED, ACCOUNT_UPDATED


class EmailInboxConfig(LiveAppConfig):
    name = "apps.email_inbox"
    label = "email_inbox"
    blueprint_stays = {
        "Account": "outside",
        "Folder": "outside",
        "SenderRule": "outside",
        "AccountAccess": "people",
        "Conversation": "history",
        "Message": "history",
        "OutgoingFile": "history",
        "Note": "history",
    }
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
    # «cuenta» alone is a check of Sales, so a Spanish «cuenta de correo» names this app's account only as a phrase.
    assistant_synonyms = (("cuenta de correo", "cuentas de correo", "account"),)
    default_auto_field = "django.db.models.BigAutoField"
    # The accounts are read every 5 minutes (their ``sync_due_at``) in a business used this week, and at the worker's
    # hourly check in one that was not: the minute of the cron only says how soon an account due is read. The
    # deliveries are handed again to the accounts' servers only when something waits (``pending``), so they never wake
    # a business that has nothing to send.
    scheduled_tasks = [
        {
            "name": "read_accounts",
            "operation": "email_inbox.account.sync",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "email_inbox.account.next_sync",
            "paced_by_use": True,
        },
        {
            "name": "resume_deliveries",
            "operation": "email_inbox.delivery.resume",
            "cron": "*/5 * * * *",
            "catch_up": "collapse",
            "pending": "email_inbox.delivery.next_resume",
        },
    ]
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
    # The bell counts the accounts whose server no longer takes their password, and apart the Microsoft accounts whose
    # permission stopped working: nothing arrives nor leaves from them until they are corrected in Settings.
    bell = [
        BellCounter(
            key="password_rejected",
            operation="email_inbox.account.count_rejected",
            route="/email_inbox/settings",
            label=_("Email accounts whose password was refused"),
            icon="ion:key-outline",
            permission="email_inbox.configure",
            refresh_on=[ACCOUNT_SYNCED, ACCOUNT_UPDATED, ACCOUNT_CONNECTED, ACCOUNT_DISCONNECTED],
            severity="danger",
            title=ngettext_lazy(
                "%(count)d email account no longer takes its password",
                "%(count)d email accounts no longer take their password",
                "count",
            ),
            body=_("Until it is corrected, its email does not arrive and nothing is sent from it."),
            action_label=_("Go to Settings"),
        ),
        BellCounter(
            key="microsoft_signed_out",
            operation="email_inbox.account.count_signed_out",
            route="/email_inbox/settings",
            label=_("Microsoft email accounts to sign in again"),
            icon="ion:log-in-outline",
            permission="email_inbox.configure",
            refresh_on=[ACCOUNT_SYNCED, ACCOUNT_UPDATED, ACCOUNT_CONNECTED, ACCOUNT_DISCONNECTED],
            severity="danger",
            title=ngettext_lazy(
                "%(count)d Microsoft email account asks to sign in with Microsoft again",
                "%(count)d Microsoft email accounts ask to sign in with Microsoft again",
                "count",
            ),
            body=_("Until someone signs in again, its email does not arrive and nothing is sent from it."),
            action_label=_("Go to Settings"),
        ),
    ]

    def mail_senders(self, ctx) -> list[tuple[str, str]]:
        """The business's mail (``base.business_mail``) asks which addresses the person behind ``ctx`` may send an invoice
        or a quote from (EMAIL_INBOX-F20): the accounts they write from, each with why nothing leaves it now (its
        password, rejected; its Microsoft permission, lost) or empty."""
        from apps.email_inbox.services import sending  # the models are not loaded yet when this module is

        return sending.senders_of(ctx)

    def mail_send(self, ctx, address: str, letter) -> None:
        """The business's mail hands over a letter to leave from the account ``address`` as the person behind ``ctx``:
        a new email of that account, whose conversation gets the customer's reply (EMAIL_INBOX-F20)."""
        from apps.email_inbox.services import sending  # the models are not loaded yet when this module is

        sending.send_letter(ctx, address, letter)
