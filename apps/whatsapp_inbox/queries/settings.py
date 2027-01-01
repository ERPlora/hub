"""The inbox's settings: whether the messages are signed (WHATSAPP_INBOX-F40) and the agent answers by itself (F14)."""

from live.context import OperationContext
from live.operations import operation

from apps.whatsapp_inbox.models.settings import Settings
from apps.whatsapp_inbox.schemas.settings import SettingsGetIn, SettingsOut


def signs_messages() -> bool:
    """Whether the business signs its messages: not until it turns it on."""
    return bool(Settings.objects.values_list("sign_messages", flat=True).first())


def answers_by_itself() -> bool:
    """Whether the agent answers what the customers write: until the business turns it off."""
    return Settings.objects.values_list("auto_reply", flat=True).first() is not False


def settings_out() -> dict:
    return {"sign_messages": signs_messages(), "auto_reply": answers_by_itself()}


@operation(
    "whatsapp_inbox.settings.get",
    kind="query",
    permission="whatsapp_inbox.configure",
    input=SettingsGetIn,
    output=SettingsOut,
    expose_api=True,
)
def settings_get(ctx: OperationContext, data: SettingsGetIn) -> dict:
    """The WhatsApp inbox's settings: whether each message a person writes goes signed with their name, and whether the
    agent answers the customers by itself. The signature is the first line of the message."""
    return settings_out()
