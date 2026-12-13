"""The business's chat with its customers (WORKBOOK.md): a public page where a customer writes with their email, and
the team answers from the Hub. Its conversations are joined to the card of Clients with that email."""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.meta import Category, LiveAppConfig, Nav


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
        "once, and whoever has the chat's permission answers it from the Hub. An answer the customer has not seen "
        "reaches their email with a link back to the chat."
    )
    verticals = []
    requires = ["customer"]
    # Out of an export of the business: its settings are each business's own, and its conversations are history.
    blueprint_stays = {
        "Settings": "settings",
        "Conversation": "history",
        "Message": "history",
        "Attachment": "history",
        "Device": "history",
        "DeviceConversation": "history",
    }
    default_auto_field = "django.db.models.BigAutoField"
    # ``chat.receive``, which the system's operations ask, is declared by no app: no role holds it.
    permissions = {
        "chat.reply": _("See the chat's conversations and answer them"),
        "chat.manage": _("Open or close the chat, share its page and show its website button"),
        "chat.public": _("Write on the chat page"),
    }
    # The page base's public door serves without a session at /p/<slug>/chat: whoever opens it holds ``chat.public``
    # and nothing else.
    public_pages = {"chat": "chat.public"}
    # A message carries up to 20 MB of photos and files, a third bigger in base64.
    public_body_bytes = 28 * 1024 * 1024
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included).
    role_permissions = {
        "hub_owner": ["chat.*"],
        "hub_admin": ["chat.*"],
        "hub_manager": ["chat.reply"],
        "hub_employee": ["chat.reply"],
    }
    # Positional (id, label, icon, path): scripts/app-icons.mjs reads every line starting with `icon =` as the
    # module's own icon. Its only entry carries the chat's icon, which «My apps» and the launcher paint.
    navigation = [
        Nav(
            "settings",
            pgettext_lazy("chat menu", "Settings"),
            "ion:chatbubbles-outline",
            "/chat/settings",
            permission="chat.manage",
        ),
    ]
