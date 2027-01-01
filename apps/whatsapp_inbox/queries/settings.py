"""The inbox's settings: whether the messages are signed (WHATSAPP_INBOX-F40)."""

from live.context import OperationContext
from live.operations import operation

from apps.whatsapp_inbox.models.settings import Settings
from apps.whatsapp_inbox.schemas.settings import SettingsGetIn, SettingsOut


def signs_messages() -> bool:
    """Whether the business signs its messages: not until it turns it on."""
    return bool(Settings.objects.values_list("sign_messages", flat=True).first())


@operation(
    "whatsapp_inbox.settings.get",
    kind="query",
    permission="whatsapp_inbox.configure",
    input=SettingsGetIn,
    output=SettingsOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "are our WhatsApp messages signed with the name of whoever writes them?",
                "does the customer see who answers them on WhatsApp?",
            ),
            "es": (
                "¿los mensajes de WhatsApp salen firmados con el nombre de quien escribe?",
                "¿ve el cliente quién le contesta por WhatsApp?",
                "¿llevan firma los mensajes de WhatsApp del equipo?",
            ),
        },
        "description": "Whether each WhatsApp message a person writes reaches the customer signed, with the name of "
        "whoever writes it on the first line."
    },
)
def settings_get(ctx: OperationContext, data: SettingsGetIn) -> dict:
    """The settings of the WhatsApp inbox: whether each message a person writes goes signed, with their name on the
    first line."""
    return {"sign_messages": signs_messages()}
