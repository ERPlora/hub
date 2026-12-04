"""The business's chat with its customers (WORKBOOK.md): a public page where a customer writes, on top of the Email
inbox, where the team answers. Chat keeps which inbox account it uses and nothing else of the mail."""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy, pgettext_lazy
from live.meta import BellCounter, Category, LiveAppConfig, Nav

from apps.chat.events import SETTINGS_UPDATED

#: The inbox's event when an account goes: the chat's own leaves the chat without one.
ACCOUNT_DISCONNECTED = "email_inbox.account.disconnected"


class ChatConfig(LiveAppConfig):
    name = "apps.chat"
    label = "chat"
    kind = "app"
    verbose_name = pgettext_lazy("app name", "Chat")
    icon = "ion:chatbubbles-outline"
    category = Category.PEOPLE
    premium = False
    # The public store's texts, which register_apps writes to shared.app.
    summary = _("Let customers write to you from your website or a QR code, and answer them in the Email inbox.")
    description = _(
        "Chat gives your business a chat page your website's button and a printed QR code lead to. The customer "
        "writes their name and email, without an account, and chats with photos and files; your team answers in the "
        "Email inbox like any email, and every answer also reaches the customer's email with a link back to the "
        "chat. It uses an account you already connected in the inbox: no other password."
    )
    verticals = []
    requires = ["email_inbox"]
    # Out of an export of the business: the account it uses lives in a mailbox outside its data, and its conversations
    # are history.
    blueprint_stays = {"Settings": "settings", "Conversation": "history"}
    default_auto_field = "django.db.models.BigAutoField"
    permissions = {
        "chat.manage": _("Choose the chat's account, share its page and show its website button"),
        "chat.public": _("Write on the chat page"),
    }
    # The page base's public door serves without a session at /p/<slug>/chat: whoever opens it holds ``chat.public``
    # and nothing else.
    public_pages = {"chat": "chat.public"}
    # A message carries up to 20 MB of photos and files, a third bigger in base64.
    public_body_bytes = 28 * 1024 * 1024
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included). Answering the chat's conversations
    # belongs to the Email inbox and its access list.
    role_permissions = {
        "hub_owner": ["chat.*"],
        "hub_admin": ["chat.*"],
        "hub_manager": [],
        "hub_employee": [],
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
    bell = [
        BellCounter(
            key="closed",
            operation="chat.page.closed_count",
            route="/chat/settings",
            label=_("Chat closed to customers"),
            icon="ion:chatbubbles-outline",
            permission="chat.manage",
            refresh_on=[SETTINGS_UPDATED, ACCOUNT_DISCONNECTED],
            severity="warning",
            title=ngettext_lazy(
                "The chat is closed to your customers",
                "The chat is closed to your customers",
                "count",
            ),
            body=_("Choose the email account the chat uses in its settings."),
            action_label=_("Go to Settings"),
        )
    ]
