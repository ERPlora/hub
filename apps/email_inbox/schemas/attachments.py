"""Schemas of opening a file of an email."""

from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema


class AttachmentFetchIn(Schema):
    conversation_id: UUID = Field(
        description="The conversation the email is in.",
        examples=["01a2cf4a-3acd-742a-bf1a-bc0d7c361c63"],
    )
    attachment_id: str = Field(
        title=gettext_noop("Attachment"),
        max_length=64,
        description="The file's id, as the email's attachments list it.",
        examples=["01a2cf4a-3acd-742a-bf1a-bc14e6f8b869"],
    )


class AttachmentOut(Schema):
    filename: str = Field(description="The file's name.")
    content_type: str = Field(description="Its type.")
    content_base64: str = Field(description="Its content, in base64.")


class LocatedOut(Schema):
    name: str = Field(description="The file's name.")
    content_type: str = Field(description="Its type.")
    content_base64: str | None = Field(
        None, description="Its content in base64, while the mailbox does not have its email yet; else none."
    )
    account_id: UUID | None = Field(None, description="The account whose mailbox has the email.")
    folder: str = Field("", description="The folder's name on the server.")
    uidvalidity: int | None = Field(None, description="The folder's UIDVALIDITY the email was read with.")
    uid: int | None = Field(None, description="The email's UID in the folder.")
    remote_id: str = Field("", description="The email's id at Microsoft, for one of a Microsoft account.")
    part: str = Field("", description="Where the file is in the email (MIME part number).")
