"""Schemas of the inbox's settings (WHATSAPP_INBOX-F40)."""

from django.utils.translation import gettext_noop
from ninja import Field, Schema

SIGN_MESSAGES = gettext_noop("Sign messages with the name of whoever writes them")


class SettingsGetIn(Schema):
    pass


class SettingsUpdateIn(Schema):
    sign_messages: bool | None = Field(
        None,
        title=SIGN_MESSAGES,
        description="Whether each text a person writes in the inbox starts with their name in bold; nothing sent changes "
        "nothing.",
    )


class SettingsOut(Schema):
    sign_messages: bool = Field(
        title=SIGN_MESSAGES, description="Whether each text a person writes in the inbox starts with their name in bold."
    )
