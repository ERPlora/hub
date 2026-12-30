"""The business's chat with its customers (WORKBOOK.md): a public page where a customer writes with their email, and
the team answers from the Hub. Its conversations are joined to the card of Clients with that email."""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy, pgettext_lazy
from live.meta import BellCounter, Category, DeviceNotice, Help, LiveAppConfig, Nav

from apps.chat.events import CONVERSATION_ERASED, CONVERSATION_READ, MESSAGE_RECEIVED


class ChatConfig(LiveAppConfig):
    name = "apps.chat"
    label = "chat"
    kind = "app"
    verbose_name = pgettext_lazy("app name", "Chat")
    icon = "ion:chatbubbles-outline"
    category = Category.PEOPLE
    premium = False
    # The public store's texts, which register_apps writes to shared.app.
    summary = _("Let customers write to you from your website or a QR code, and answer them from the Hub.")
    description = _(
        "Chat gives your business a chat page your website's button and a printed QR code lead to. The customer "
        "writes with their email, without an account, and sends photos and files; the message reaches your team at "
        "once, with the bell and a sound, and by email if nobody reads it within 5 minutes. Whoever has the chat's "
        "permission answers it from the Hub, and each answer reaches the customer's email too, with the link to "
        "continue in the chat and to stop those emails."
    )
    verticals = []
    requires = ["customer"]
    # Out of an export of the business: its settings are each business's own, and its conversations and the visitors
    # it blocked are history.
    blueprint_stays = {
        "Settings": "settings",
        "Conversation": "history",
        "Message": "history",
        "Attachment": "history",
        "BlockedEmail": "history",
    }
    # What these words mean to the Hub's assistant (base.assistant.relevance.synonyms). People also call a WhatsApp or an
    # email a «chat»: named beside what only this app counts, «el chat de Raúl» does not make every tool of this app the
    # first ones offered, and the other inboxes keep their place in the turn.
    assistant_synonyms = (("chat", "chats", "unread"),)
    # The codes the operations answer that no field of a model names, as the assistant says them.
    choices = {
        "message_author": (
            ("customer", pgettext_lazy("chat author", "Customer")),
            ("agent", pgettext_lazy("chat author", "Team")),
        ),
        "format": (("png", "PNG"), ("svg", "SVG")),
    }
    default_auto_field = "django.db.models.BigAutoField"
    # ``chat.receive``, which the system's operations ask, is declared by no app: no role holds it.
    permissions = {
        "chat.reply": _("See the chat's conversations and answer them"),
        "chat.manage": _("Open or close the chat, share its page and show its website button"),
        "chat.public": _("Write on the chat page"),
    }
    # The page base's public door serves without a session: whoever opens it holds ``chat.public`` and nothing else. It
    # is at the root of the business's address, /chat, and /chat/<key> for the link of an email, whose key (keys.py: an
    # HMAC-SHA256 in base64url without padding) takes only that exact form, so no screen of the team under /chat/ is its.
    public_pages = {"chat": "chat.public"}
    public_root_pages = {"chat": "[A-Za-z0-9_-]{43}"}
    # The business's website opens that page in a window, a frame of its own host.
    public_framed = {"chat"}
    # A light page of its own, Bootstrap with the website's look and no Ionic nor shell: the bundle of that Vite entry.
    public_entries = {"chat": "frontend/chat-page.ts"}
    # A message carries up to 20 MB of photos and files, a third bigger in base64.
    public_body_bytes = 28 * 1024 * 1024
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included).
    role_permissions = {
        "hub_owner": ["chat.*"],
        "hub_admin": ["chat.*"],
        "hub_manager": ["chat.reply"],
        "hub_employee": ["chat.reply"],
    }
    # Every minute while an answer's email waits to be tried again (CHAT-F10) or a message waits for its email to the
    # team (CHAT-F15), and once a day while a conversation's last message is 365 days old (CHAT-F23); the scheduler
    # leaves the business alone otherwise.
    scheduled_tasks = [
        {
            "name": "reply_emails",
            "operation": "chat.reply_email.run",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "chat.reply_email.next_due",
        },
        {
            "name": "team_alerts",
            "operation": "chat.team_alert.run",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "chat.team_alert.next_due",
        },
        {
            "name": "expiry",
            "operation": "chat.conversation.expire",
            "cron": "41 3 * * *",
            "catch_up": "collapse",
            "pending": "chat.conversation.next_expiry",
        },
    ]
    # Positional (id, label, icon, path): scripts/app-icons.mjs reads every line starting with `icon =` as the
    # module's own icon. «My apps» and the launcher paint the first entry's icon, the chat's.
    navigation = [
        Nav(
            "conversations",
            pgettext_lazy("chat menu", "Conversations"),
            "ion:chatbubbles-outline",
            "/chat/conversations",
            permission="chat.reply",
        ),
        Nav(
            "settings",
            pgettext_lazy("chat menu", "Settings"),
            "ion:settings-outline",
            "/chat/settings",
            permission="chat.manage",
        ),
    ]
    help = Help()
    # The bell counts the conversations with a message of a customer nobody of the team has read (CHAT-F14); its button
    # opens the chat window over the screen in view, which nobody has to leave to answer.
    bell = [
        BellCounter(
            key="unread",
            operation="chat.conversation.count_unread",
            route="/chat/window",
            label=_("Unread chat conversations"),
            icon="ion:chatbubbles-outline",
            permission="chat.reply",
            refresh_on=[MESSAGE_RECEIVED, CONVERSATION_READ, CONVERSATION_ERASED],
            severity="warning",
            title=ngettext_lazy(
                "%(count)d unread chat conversation", "%(count)d unread chat conversations", "count"
            ),
            body=_("If nobody reads a message in 5 minutes, an email goes to whoever answers the chat."),
            action_label=_("Read the conversations"),
        )
    ]
    # The installed app tells the device of each new message of a customer, with who and what they wrote; a tap opens
    # that conversation in the chat window over the screen in view.
    notices = [
        DeviceNotice(
            key="unread",
            operation="chat.conversation.notices",
            title=[_("Chat · {display_name}"), _("New chat message")],
            body=["{last_message_preview}"],
            route="/chat/window?conversation={id}",
            permission="chat.reply",
            refresh_on=[MESSAGE_RECEIVED],
        )
    ]
