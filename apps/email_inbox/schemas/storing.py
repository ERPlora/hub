"""Schemas of what a reading of a mailbox keeps: a batch of the emails of one folder, and those no longer there. Over
IMAP an email is known by its UID in the folder; through Graph, by its id at Microsoft."""

import datetime as dt
from typing import Literal
from uuid import UUID

from ninja import Field, Schema

FolderRole = Literal["inbox", "sent"]


class AddressIn(Schema):
    address: str = Field(max_length=254, description="An email address.")
    name: str = Field("", max_length=200, description="The name that goes with it, if any.")


class FileIn(Schema):
    id: str = Field(description="The Hub's own id of the file.")
    name: str = Field(max_length=255, description="The file's name.")
    content_type: str = Field(max_length=255, description="Its type.")
    size: int = Field(ge=0, description="Its size in bytes.")
    content_id: str = Field("", description="Its Content-ID, for a picture inside the formatted text.")
    part: str = Field("", description="Where it is in the mailbox's copy of the email (IMAP part number).")


class ReadEmailIn(Schema):
    uid: int | None = Field(None, ge=1, description="Its UID in the folder (IMAP).")
    remote_id: str = Field("", max_length=500, description="Its id at Microsoft (Graph).")
    message_id: str = Field(max_length=500, description="Its Message-ID, without angle brackets.")
    in_reply_to: str = Field("", max_length=500, description="The email it answers.")
    references: str = Field("", description="The ids of its thread, separated by a space.")
    from_address: str = Field("", max_length=254, description="Who sends it.")
    from_name: str = Field("", max_length=200, description="The sender's name.")
    to: list[AddressIn] = Field(default_factory=list, description="Whom it goes to.")
    cc: list[AddressIn] = Field(default_factory=list, description="Whom it goes to in copy.")
    reply_to: list[AddressIn] = Field(default_factory=list, description="Whom it asks to be answered.")
    subject: str = Field("", max_length=500, description="Its subject.")
    sent_at: dt.datetime = Field(description="Its date.")
    text: str = Field("", description="Its text without what it quotes.")
    quoted: str = Field("", description="What it quotes.")
    html: str = Field("", description="Its formatted text, sanitized.")
    attachments: list[FileIn] = Field(default_factory=list, description="Its files, without their content.")
    headers: dict[str, str] = Field(default_factory=dict, description="The headers that decide its view.")
    incomplete: bool = Field(False, description="It could not be read whole.")


class StoreIn(Schema):
    account_id: UUID = Field(description="The account read.")
    folder: FolderRole = Field(description="The folder read: the inbox or the sent folder.")
    name: str = Field(max_length=255, description="The folder's name on the server.")
    uidvalidity: int | None = Field(None, description="The folder's UIDVALIDITY (IMAP).")
    last_uid: int | None = Field(
        None, description="Where the folder's reading is left after this batch; none while a full reading goes on."
    )
    delta_link: str | None = Field(
        None, description="Through Graph, the link the folder's reading is left at; none until its last page."
    )
    history: bool = Field(False, description="The last 30 days of a full reading: kept closed and without notices.")
    emails: list[ReadEmailIn] = Field(default_factory=list, max_length=100, description="The emails read.")


class StoreOut(Schema):
    found: bool = Field(description="Whether the account is still connected.")
    stored: int = Field(description="Emails new to the inbox.")
    matched: int = Field(description="Emails the inbox already had.")


class RemoveGoneIn(Schema):
    account_id: UUID = Field(description="The account read.")
    folder: FolderRole = Field(description="The folder read.")
    uidvalidity: int | None = Field(None, description="The folder's UIDVALIDITY the UIDs belong to.")
    uids: list[int] = Field(default_factory=list, description="The UIDs no longer in the folder (IMAP).")
    remote_ids: list[str] = Field(default_factory=list, description="The ids at Microsoft no longer in it (Graph).")


class RemoveGoneOut(Schema):
    removed: int = Field(description="Emails taken out of the inbox.")
