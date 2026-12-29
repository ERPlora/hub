"""The email inbox: the business's shared mailboxes, read and answered from the Hub (WORKBOOK.md).

The mail stays on its server: the Hub reads the inbox and the sent folder of every account the business connected,
and sends through the account's own server.
"""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy, pgettext_lazy
from live.meta import BellCounter, Category, DeviceNotice, Help, LiveAppConfig, Nav

from apps.email_inbox.events import (
    ACCOUNT_CONNECTED,
    ACCOUNT_DISCONNECTED,
    ACCOUNT_SYNCED,
    ACCOUNT_UPDATED,
    ASSIGNED,
    ASSIGNED_AWAITING_EVENTS,
    DRAFT_FAILED,
    AWAITING_REPLY_EVENTS,
    FAILED_EVENTS,
    NOTICE_EVENTS,
)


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
        "Draft": "history",
    }
    # What a conversation's row says of the emails scheduled in it, with the words of its mark.
    choices = {
        "scheduled_state": (
            ("scheduled", pgettext_lazy("email draft", "Scheduled")),
            ("failed", pgettext_lazy("email draft", "Not sent")),
        )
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
    # a business that has nothing to send; a sent draft whose screen was closed leaves at the next minute.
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
        {
            "name": "send_drafts",
            "operation": "email_inbox.draft.send_due",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "email_inbox.draft.next_due",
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
    help = Help()
    # The bell counts the accounts whose server no longer takes their password, and apart the Microsoft accounts whose
    # permission stopped working: nothing arrives nor leaves from them until they are corrected in Settings. For whoever
    # reads the inbox, the customer emails waiting for an answer (EMAIL_INBOX-F05) and, apart, what somebody else
    # assigned to them (F15): only «Important» and only the accounts they see. For whoever may answer, their own scheduled
    # emails that could not leave at their time (F30).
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
            body=ngettext_lazy(
                "Until it is corrected, its email does not arrive and nothing is sent from it.",
                "Until they are corrected, their email does not arrive and nothing is sent from them.",
                "count",
            ),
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
            body=ngettext_lazy(
                "Until someone signs in again, its email does not arrive and nothing is sent from it.",
                "Until someone signs in again, their email does not arrive and nothing is sent from them.",
                "count",
            ),
            action_label=_("Go to Settings"),
        ),
        BellCounter(
            key="awaiting_reply",
            operation="email_inbox.conversation.count_awaiting_reply",
            route="/email_inbox/inbox?awaiting_reply=true",
            label=_("Customer emails waiting for an answer"),
            icon="ion:mail-unread-outline",
            permission="email_inbox.view",
            refresh_on=AWAITING_REPLY_EVENTS,
            severity="warning",
            title=ngettext_lazy(
                "%(count)d customer email waiting for an answer",
                "%(count)d customer emails waiting for an answer",
                "count",
            ),
            body=_("Whoever wrote is waiting for an answer from the team."),
            action_label=_("Answer the customers"),
        ),
        BellCounter(
            key="assigned_to_me",
            operation="email_inbox.conversation.count_assigned",
            route="/email_inbox/inbox?assigned=me&awaiting_reply=true",
            label=_("Conversations assigned to you waiting for an answer"),
            icon="ion:person-add-outline",
            permission="email_inbox.view",
            refresh_on=ASSIGNED_AWAITING_EVENTS,
            severity="info",
            title=ngettext_lazy(
                "%(count)d conversation assigned to you waiting for an answer",
                "%(count)d conversations assigned to you waiting for an answer",
                "count",
            ),
            body=_("Whoever wrote is waiting for your answer."),
            action_label=_("See my conversations"),
        ),
        BellCounter(
            key="scheduled_failed",
            operation="email_inbox.draft.count_failed",
            route="/email_inbox/inbox?folder=scheduled",
            label=_("Scheduled emails that were not sent"),
            icon="ion:time-outline",
            permission="email_inbox.reply",
            refresh_on=FAILED_EVENTS,
            severity="danger",
            title=ngettext_lazy(
                "%(count)d scheduled email was not sent",
                "%(count)d scheduled emails were not sent",
                "count",
            ),
            body=ngettext_lazy(
                'It stays in "Scheduled" until you send it again or change its time.',
                'They stay in "Scheduled" until you send them again or change their time.',
                "count",
            ),
            action_label=ngettext_lazy("See the email", "See the emails", "count"),
        ),
    ]
    # The installed app tells the device of each customer email left waiting, with who and the subject, of each
    # conversation somebody else assigned to the person, and of each of their scheduled emails that was not sent, with
    # whom it was for and why; a tap opens that conversation in the inbox (a new email, its page).
    notices = [
        DeviceNotice(
            key="awaiting_reply",
            operation="email_inbox.conversation.notices",
            title=[_("Email · {display_name}"), _("Customer email waiting for an answer")],
            body=["{subject}"],
            route="/email_inbox/inbox?conversation={id}",
            permission="email_inbox.view",
            refresh_on=NOTICE_EVENTS,
        ),
        DeviceNotice(
            key="assigned",
            operation="email_inbox.conversation.assigned_notices",
            title=[_("Conversation assigned to you")],
            body=["{display_name}", "{subject}"],
            route="/email_inbox/inbox?conversation={id}",
            permission="email_inbox.view",
            refresh_on=[ASSIGNED],
        ),
        DeviceNotice(
            key="scheduled_failed",
            operation="email_inbox.draft.failed_notices",
            title=[_("A scheduled email was not sent")],
            body=["{display_name}", "{reason}"],
            route="/email_inbox/inbox?{opens}",
            permission="email_inbox.reply",
            refresh_on=[DRAFT_FAILED],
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
