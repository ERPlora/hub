"""Schemas of the inbox's settings (WHATSAPP_INBOX-F14, F40)."""

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict

SIGN_MESSAGES = gettext_noop("Sign messages with the name of whoever writes them")

AUTO_REPLY = gettext_noop("The agent answers by itself")


class SettingsGetIn(Schema):
    pass


class SettingsUpdateIn(Schema):
    model_config = ConfigDict(json_schema_extra={"examples": [{"sign_messages": True}]})

    sign_messages: bool | None = Field(
        None,
        title=SIGN_MESSAGES,
        description="Whether each text a person writes in the inbox starts with their name in bold; nothing sent changes "
        "nothing.",
    )
    auto_reply: bool | None = Field(
        None,
        title=AUTO_REPLY,
        description="Whether the agent answers what the customers write; off, only people answer. Nothing sent changes nothing.",
    )


class SettingsOut(Schema):
    sign_messages: bool = Field(
        title=SIGN_MESSAGES, description="Whether each text a person writes in the inbox starts with their name in bold."
    )
    auto_reply: bool = Field(title=AUTO_REPLY, description="Whether the agent answers what the customers write.")
