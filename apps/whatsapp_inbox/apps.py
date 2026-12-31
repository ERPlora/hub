"""The WhatsApp inbox: the business's WhatsApp conversations, read and answered from the Hub (WORKBOOK.md).

The WhatsApp Business account, Meta's webhook and the approved templates live in the SaaS: messages
come in through ``/internal`` and go out through it (WORKBOOK «Contrato con el SaaS»).
"""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy, pgettext_lazy
from live.meta import BellCounter, Category, DeviceNotice, Help, LiveAppConfig, Nav

from apps.whatsapp_inbox.events import ASSIGNED, ASSIGNED_AWAITING_EVENTS, AWAITING_REPLY_EVENTS, NOTICE_EVENTS


NOT_YET = pgettext_lazy("whatsapp connect", "Connecting the number from here is not available yet.")


class WhatsappInboxConfig(LiveAppConfig):
    name = "apps.whatsapp_inbox"
    label = "whatsapp_inbox"
    blueprint_stays = {
        "AgentTurn": "internal",
        "Channel": "outside",
        "Conversation": "history",
        "Message": "history",
        "Note": "history",
        "Proposal": "history",
        "Settings": "settings",
        "TemplateSample": "outside",
        "Template": "outside",
    }
    kind = "app"
    verbose_name = _("WhatsApp inbox")
    icon = "ion:chatbubbles-outline"
    category = Category.ORGANIZATION
    premium = False
    # The public store's texts, which register_apps writes to shared.app.
    summary = _(
        "Your business's WhatsApp in the Hub: read, answer, assign and close every conversation."
    )
    description = _(
        "WhatsApp inbox brings your business's WhatsApp number into the Hub: every customer who "
        "writes has one conversation, joined to their customer card by phone. Your team reads and "
        "answers from any device, assigns each conversation, marks it open, pending or closed and "
        "leaves internal notes. After 24 hours without a message from the customer it offers your "
        "templates approved by Meta, and marketing ones only reach customers who gave their consent."
    )
    verticals = ["hair_salon", "restaurant"]
    requires = ["customer", "agent"]
    # What the agent does here (apps.agent.work): the owner reads it before assigning it.
    agent_work = _(
        "Answers your customers: books their appointments and tables, repeats their orders and answers questions about "
        "your business."
    )
    default_auto_field = "django.db.models.BigAutoField"
    # What these words mean to the Hub's assistant (base.assistant.relevance.synonyms). A «plantilla» and a «mensaje» are the
    # inbox's template and message (whatsapp_inbox.template, whatsapp_inbox.message), as «template» and «message»
    # already are in English; a business template (base.blueprint) or the staff a «plantilla» also names are said with
    # their own words beside it («plantilla de negocio», «el personal»).
    assistant_synonyms = (
        ("plantilla", "plantillas", "template", "templates"),
        ("mensaje", "mensajes", "message", "messages"),
    )
    # Not declared on purpose: ``whatsapp_inbox.receive``, which only the system context holds (the
    # doors erplora.com calls through /internal and the reactions to Customers).
    permissions = {
        "whatsapp_inbox.view": _("Read conversations"),
        "whatsapp_inbox.reply": _("Reply, add notes and take a free conversation"),
        "whatsapp_inbox.assign": _("Assign conversations to others and take them from others"),
        "whatsapp_inbox.configure": _("Connect the number and manage the templates and settings"),
        "whatsapp_inbox.erase": _("Erase a number's data"),
    }
    # The kinds of a button a template made here takes, by the names its sheet gives them: the assistant's card says each
    # button so. Meta's own kinds, made in WhatsApp Manager, are no closed list. Why the number cannot be connected from
    # here, as the settings say it, and why nothing can be sent, as the composer says it.
    choices = {
        "connect_unavailable": (
            ("not_configured", pgettext_lazy("whatsapp connect", "WhatsApp is not available in ERPlora yet.")),
            ("window_unavailable", NOT_YET),
            ("popups_blocked", NOT_YET),
        ),
        "send_blocked": (
            ("not_connected", _("WhatsApp is not connected: connect the number in Settings to send.")),
            ("unconfigured", _("This Hub cannot reach erplora.com, so nothing can be sent from it.")),
        ),
        "proposal_status": (
            ("done", pgettext_lazy("whatsapp proposal", "Accepted and done")),
            ("failed", pgettext_lazy("whatsapp proposal", "Accepted, could not be done")),
            ("refused", pgettext_lazy("whatsapp proposal", "Refused")),
        ),
        "button_type": (
            ("QUICK_REPLY", pgettext_lazy("whatsapp button", "Quick reply")),
            ("URL", pgettext_lazy("whatsapp button", "Link")),
            ("PHONE_NUMBER", pgettext_lazy("whatsapp button", "Call")),
        )
    }
    # The files of the templates' headers (samples.py), which the template's sheet shows to the hub's people only
    # (base.media serves them at /p/media/ to a session of this hub; a visitor gets a 404).
    members_media = ["whatsapp_inbox/samples/"]
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included).
    role_permissions = {
        "hub_owner": ["whatsapp_inbox.*"],
        "hub_admin": ["whatsapp_inbox.*"],
        "hub_manager": [
            "whatsapp_inbox.view",
            "whatsapp_inbox.reply",
            "whatsapp_inbox.assign",
        ],
        "hub_employee": ["whatsapp_inbox.view", "whatsapp_inbox.reply"],
    }
    # The worker hands erplora.com again, with SKIP LOCKED, the messages, erasures and templates whose delivery after the
    # COMMIT never ended (cron in UTC), only when one is left on its way (its ``pending``).
    scheduled_tasks = [
        {
            "name": "resume_deliveries",
            "operation": "whatsapp_inbox.delivery.resume",
            "cron": "*/5 * * * *",
            "catch_up": "collapse",
            "pending": "whatsapp_inbox.delivery.next_resume",
        },
        # The agent's turns lost on their way or cut half-way, and the changes nobody of the team said yes to in time.
        {
            "name": "resume_agent_turns",
            "operation": "whatsapp_inbox.agent_turn.resume",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "whatsapp_inbox.agent_turn.next_resume",
        },
        {
            "name": "expire_proposals",
            "operation": "whatsapp_inbox.proposal.expire_due",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "whatsapp_inbox.proposal.next_expiry",
        },
    ]
    # Positional (id, label, icon, path): scripts/app-icons.mjs reads every line starting with
    # `icon =` as the module's own icon. Registered icons only (UI-REQUESTS.md asks for logo-whatsapp).
    navigation = [
        Nav(
            "inbox", pgettext_lazy("whatsapp menu", "Inbox"), "ion:chatbubbles-outline", "/whatsapp_inbox/inbox",
            permission="whatsapp_inbox.view",
        ),
        Nav(
            "settings",
            pgettext_lazy("whatsapp menu", "Settings"),
            "ion:settings-outline",
            "/whatsapp_inbox/settings",
            permission="whatsapp_inbox.configure",
        ),
    ]
    # The bell counts the customers waiting for an answer the inbox's summary counts, leading to the inbox
    # (WHATSAPP_INBOX-F09), and apart, for each person, those somebody else assigned to them (F07).
    bell = [
        BellCounter(
            key="awaiting_reply",
            operation="whatsapp_inbox.conversation.count_awaiting_reply",
            route="/whatsapp_inbox/inbox?awaiting_reply=true",
            label=_("WhatsApp customers waiting for an answer"),
            icon="ion:chatbubbles-outline",
            permission="whatsapp_inbox.view",
            refresh_on=AWAITING_REPLY_EVENTS,
            severity="warning",
            title=ngettext_lazy(
                "%(count)d WhatsApp customer waiting for an answer",
                "%(count)d WhatsApp customers waiting for an answer",
                "count",
            ),
            body=_("Answer within 24 hours of their last message: after that, WhatsApp only lets you send an approved template."),
            action_label=_("Answer the customers"),
        ),
        BellCounter(
            key="assigned_to_me",
            operation="whatsapp_inbox.conversation.count_assigned",
            route="/whatsapp_inbox/inbox?assigned=me&awaiting_reply=true",
            label=_("WhatsApp conversations assigned to you waiting for an answer"),
            icon="ion:person-add-outline",
            permission="whatsapp_inbox.view",
            refresh_on=ASSIGNED_AWAITING_EVENTS,
            severity="info",
            title=ngettext_lazy(
                "%(count)d WhatsApp conversation assigned to you waiting for an answer",
                "%(count)d WhatsApp conversations assigned to you waiting for an answer",
                "count",
            ),
            body=_("Whoever wrote is waiting for your answer."),
            action_label=_("See my conversations"),
        ),
    ]
    # The Home's health row, for who runs the business (base.E021 checks it at start): whether the number is connected.
    health = {
        "operation": "whatsapp_inbox.channel.health",
        "permission": "whatsapp_inbox.configure",
        "route": "/whatsapp_inbox/settings",
        "action": _("Connect WhatsApp"),
        "titles": {
            "ok": _("WhatsApp connected"),
            "no_signal": _("WhatsApp needs reconnecting"),
            "not_configured": _("WhatsApp not connected"),
            "unknown": _("We couldn't check WhatsApp"),
        },
    }
    # The installed app tells the device of each message of a customer left waiting for an answer, with who and what she
    # wrote, and of each conversation somebody else assigned to the person; a tap opens that conversation in the inbox.
    notices = [
        DeviceNotice(
            key="awaiting_reply",
            operation="whatsapp_inbox.conversation.notices",
            title=[_("WhatsApp · {display_name}"), _("WhatsApp customer waiting for an answer")],
            body=["{last_message_preview}"],
            route="/whatsapp_inbox/inbox?conversation={id}",
            permission="whatsapp_inbox.view",
            refresh_on=NOTICE_EVENTS,
        ),
        DeviceNotice(
            key="assigned",
            operation="whatsapp_inbox.conversation.assigned_notices",
            title=[_("WhatsApp conversation assigned to you")],
            body=["{display_name}", "{last_message_preview}"],
            route="/whatsapp_inbox/inbox?conversation={id}",
            permission="whatsapp_inbox.view",
            refresh_on=[ASSIGNED],
        ),
    ]
    help = Help(
        videos={"es": "wuOthkVm7hI", "en": "Dh707J4Xc30"},
        flow_videos={
            "WHATSAPP_INBOX-F14": {"es": ["9xHCJhfuBSQ"], "en": ["HKld-uf0njI"]},
            "WHATSAPP_INBOX-F16": {"es": ["bdZh9fc-kM8"], "en": ["mEqjI-FsgX8"]},
            "WHATSAPP_INBOX-F17": {"es": ["9xHCJhfuBSQ"], "en": ["HKld-uf0njI"]},
        },
    )

    agent_waiting_resume = "whatsapp_inbox.agent_turn.resume"

    def agent_waiting_since(self):
        """Since when the oldest turn of the agent nobody has begun waits (``base.agent_waits``)."""
        from apps.whatsapp_inbox import queries  # the models are not loaded yet when this module is

        return queries.agent_turns.waiting_since()
