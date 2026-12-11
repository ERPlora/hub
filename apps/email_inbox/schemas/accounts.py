"""Schemas of the connected accounts: reading them in the inbox and in Settings, finding and trying their servers, who
sees each one and the chat's account. No output carries a password, nor its sealed form."""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from django.core.exceptions import ValidationError
from django.core.validators import EmailValidator, validate_email
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import AfterValidator, SecretStr, StringConstraints

from base.schemas.assistant import names
from base.schemas.people import HubRole

Security = Literal["ssl", "starttls"]
AccountStatus = Literal["connected", "importing", "password_rejected", "unreachable"]
Transport = Literal["imap", "graph"]
#: The server fields of an account, incoming then outgoing.
SERVER_FIELDS = (
    "imap_host",
    "imap_port",
    "imap_security",
    "imap_username",
    "smtp_host",
    "smtp_port",
    "smtp_security",
    "smtp_username",
)

ACCOUNT = gettext_noop("Email account")
# The assistant's card names an account by its address, and a person as the team sees them.
AN_ACCOUNT = names("email_inbox.account.get", name=("address",))
A_PERSON = names("base.hub_user.get")


def _address(value: str) -> str:
    try:
        validate_email(value)
    except ValidationError:
        raise ValueError(str(EmailValidator.message)) from None
    return value


Address = Annotated[str, StringConstraints(strip_whitespace=True, max_length=254), AfterValidator(_address)]
Host = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]
Username = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=254)]
Port = Annotated[int, Field(ge=1, le=65535)]
Password = Annotated[SecretStr, Field(min_length=1, max_length=500)]


# Reading


class EmailAccountListIn(Schema):
    settings: bool = Field(
        False,
        description="Settings' list: every account, with who sees it and its servers (only for who configures).",
    )


class EmailAccountPersonOut(Schema):
    id: UUID = Field(description="The person's id in this business.")
    name: str = Field(description="Their name, as the team sees it.")


class EmailAccountOut(Schema):
    id: UUID = Field(description="The account's id.")
    address: str = Field(description="Its email address.")
    status: AccountStatus = Field(
        description="connected; importing (reading its last 30 days); password_rejected (its server no longer takes "
        "the password: nothing arrives or leaves until it is corrected); unreachable (its server does not answer)."
    )
    status_message: str = Field(description="What its server said at the last failure, as it said it.")
    transport: Transport = Field(
        description="imap: read and sent through its own servers with its password; graph: a Microsoft mailbox, "
        "reached by signing in with Microsoft (password_rejected then means its permission must be given again)."
    )
    is_chat: bool = Field(description="Whether the business's chat uses it (it goes first).")
    unread: int = Field(description="Its conversations with unread emails, in «Important».")
    connected_at: datetime = Field(description="When it was connected.")
    synced_at: datetime | None = Field(description="Its last good reading.")
    unreachable_since: datetime | None = Field(description="Since when its server has not answered.")
    people: list[EmailAccountPersonOut] | None = Field(None, description="Settings: who sees it.")
    connected_by: EmailAccountPersonOut | None = Field(None, description="Settings: who connected it.")
    signed_in_as: str | None = Field(None, description="Settings: the Microsoft account it was signed in with.")
    imap_host: str | None = Field(None, description="Settings: its incoming (IMAP) server.")
    imap_port: int | None = Field(None, description="Settings: the incoming server's port.")
    imap_security: Security | None = Field(None, description="Settings: the incoming server's security.")
    imap_username: str | None = Field(None, description="Settings: the incoming server's user.")
    smtp_host: str | None = Field(None, description="Settings: its outgoing (SMTP) server.")
    smtp_port: int | None = Field(None, description="Settings: the outgoing server's port.")
    smtp_security: Security | None = Field(None, description="Settings: the outgoing server's security.")
    smtp_username: str | None = Field(None, description="Settings: the outgoing server's user.")


class EmailAccountListOut(Schema):
    rows: list[EmailAccountOut] = Field(description="The accounts, the chat's first, then as they were connected.")


class EmailAccountSendersIn(Schema):
    """No input: the accounts the caller may send from."""


class EmailAccountSenderOut(Schema):
    id: UUID = Field(description="The account's id.")
    address: str = Field(description="Its email address.")
    status: AccountStatus = Field(description="Its state: one whose password was refused sends nothing.")


class EmailAccountSendersOut(Schema):
    rows: list[EmailAccountSenderOut] = Field(description="The accounts the caller may send from.")


class EmailAccountCountIn(Schema):
    """No input: the accounts whose server no longer takes their password."""


class EmailAccountCountOut(Schema):
    count: int = Field(description="How many accounts wait for their password to be corrected.")


class EmailAgentListIn(Schema):
    account_id: UUID | None = Field(
        None,
        description="The account whose people to list; none: the whole team, to choose who sees an account "
        "(only for who configures).",
    )
    search: Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)] | None = Field(
        None, description="Part of the person's name."
    )
    limit: int = Field(50, ge=1, le=100, description="How many rows to return, at most 100.")
    offset: int = Field(0, ge=0, description="How many rows to skip, to read the next pages.")


class EmailAgentOut(Schema):
    id: UUID = Field(description="The person's id in this business.")
    name: str = Field(description="Their name, as the team sees it.")
    # Named as the team's roles, not as this app's own ``role`` (a folder's).
    role: HubRole = Field(description="Their role in the business.", json_schema_extra={"choices_of": "base.role"})


class EmailAgentPage(Schema):
    rows: list[EmailAgentOut] = Field(description="The people of this page, by name.")
    total: int = Field(description="How many people match, across every page.")
    limit: int = Field(description="The page size asked for.")
    offset: int = Field(description="The rows skipped.")


# Finding and trying the servers


class EmailAccountDiscoverIn(Schema):
    address: Address = Field(description="The email address whose servers to find.")


class MicrosoftOut(Schema):
    kind: Literal["work", "personal"] = Field(description="work: Microsoft 365; personal: Outlook.com, Hotmail or Live.")
    admin_consent_url: str | None = Field(
        description="Work accounts: Microsoft's page where an administrator approves ERPlora for the organization."
    )


class EmailAccountDiscoverOut(Schema):
    found: bool = Field(description="Whether its servers were found; if not, they are written by hand.")
    is_gmail: bool = Field(description="Email at Google (Gmail or Google Workspace): it needs an app password.")
    microsoft: MicrosoftOut | None = Field(
        None, description="Email at Microsoft: it is connected by signing in with Microsoft, never with a password."
    )
    imap_host: str | None = Field(None, description="The incoming (IMAP) server found.")
    imap_port: int | None = Field(None, description="Its port.")
    imap_security: Security | None = Field(None, description="Its security.")
    imap_username: str | None = Field(None, description="Its user.")
    smtp_host: str | None = Field(None, description="The outgoing (SMTP) server found.")
    smtp_port: int | None = Field(None, description="Its port.")
    smtp_security: Security | None = Field(None, description="Its security.")
    smtp_username: str | None = Field(None, description="Its user.")


class EmailAccountConnectIn(Schema):
    address: Address = Field(description="The mailbox's email address.")
    password: Password = Field(description="The mailbox's password (with Gmail, an app password); never shown again.")
    imap_host: Host | None = Field(None, description="The incoming (IMAP) server; none: found as Thunderbird does.")
    imap_port: Port | None = Field(None, description="The incoming server's port.")
    imap_security: Security | None = Field(None, description="The incoming server's security.")
    imap_username: Username | None = Field(None, description="The incoming server's user; none: the address.")
    smtp_host: Host | None = Field(None, description="The outgoing (SMTP) server.")
    smtp_port: Port | None = Field(None, description="The outgoing server's port.")
    smtp_security: Security | None = Field(None, description="The outgoing server's security.")
    smtp_username: Username | None = Field(None, description="The outgoing server's user; none: the address.")


class EmailAccountConnectOut(Schema):
    id: UUID = Field(description="The account's id.")
    address: str = Field(description="Its email address.")
    status: AccountStatus = Field(description="importing: its last 30 days are being read.")


class EmailAccountUpdateIn(Schema):
    account_id: UUID = Field(description="The account to correct.")
    password: Password = Field(description="Its password, the new one or the same: the servers are tried with it.")
    imap_host: Host = Field(description="The incoming (IMAP) server.")
    imap_port: Port = Field(description="The incoming server's port.")
    imap_security: Security = Field(description="The incoming server's security.")
    imap_username: Username = Field(description="The incoming server's user.")
    smtp_host: Host = Field(description="The outgoing (SMTP) server.")
    smtp_port: Port = Field(description="The outgoing server's port.")
    smtp_security: Security = Field(description="The outgoing server's security.")
    smtp_username: Username = Field(description="The outgoing server's user.")


# Who sees it, disconnecting it, the chat's


class EmailAccountRefIn(Schema):
    account_id: UUID = Field(title=ACCOUNT, description="The account's id.", json_schema_extra=AN_ACCOUNT)


class EmailAccountGetIn(Schema):
    id: UUID = Field(description="The account's id.")


class EmailAccountRefOut(Schema):
    id: UUID = Field(description="The account's id.")


class EmailAccountAccessIn(Schema):
    account_id: UUID = Field(title=ACCOUNT, description="The account's id.", json_schema_extra=AN_ACCOUNT)
    people: list[Annotated[UUID, Field(json_schema_extra=A_PERSON)]] = Field(
        max_length=500,
        title=gettext_noop("Who sees it"),
        description="Every person of the team who sees it; whoever connected it always does.",
    )


class EmailAccountAccessOut(Schema):
    id: UUID = Field(description="The account's id.")
    people: list[EmailAccountPersonOut] = Field(description="Who sees it now.")


class EmailAccountChatIn(Schema):
    account_id: UUID | None = Field(description="The account the business's chat uses; none: no account.")


class EmailAccountChatOut(Schema):
    account_id: UUID | None = Field(description="The account the chat uses now.")
