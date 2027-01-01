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
    ai={
        "asks": {
            "en": (
                "are our WhatsApp messages signed with the name of whoever writes them?",
                "does the customer see who answers them on WhatsApp?",
                "is WhatsApp answering our customers by itself?",
            ),
            "es": (
                "¿los mensajes de WhatsApp salen firmados con el nombre de quien escribe?",
                "¿ve el cliente quién le contesta por WhatsApp?",
                "¿llevan firma los mensajes de WhatsApp del equipo?",
                "¿está contestando WhatsApp por sí solo a los clientes?",
            ),
        },
        "description": "Whether each WhatsApp message a person writes reaches the customer signed, with the name of "
        "whoever writes it on the first line, and whether the agent answers by itself what the customers write."
    },
)
def settings_get(ctx: OperationContext, data: SettingsGetIn) -> dict:
    """The WhatsApp inbox's settings: whether each message a person writes goes signed with their name, and whether the
    agent answers the customers by itself. The signature is the first line of the message."""
    return settings_out()
