"""A photo or a file of a chat conversation, brought from the business's file store for whoever holds its key and for
the team."""

import base64
import uuid

import pytest
from django.core.files.storage import storages
from live.errors import NotFound, OperationError
from live.operations import INTERNAL, get

from apps.chat.keys import key_for
from apps.chat.models import Attachment, Conversation
from apps.chat.schemas.messages import AttachmentIn, AttachmentOut
from apps.chat.schemas.public import PublicAttachmentIn
from base.assistant.tools import is_tool

from .conftest import HUB_DB, Browser, run, team

pytestmark = [HUB_DB, pytest.mark.usefixtures("hub_files")]

JPEG = b"\xff\xd8JPG"
PHOTO = {"name": "color.jpg", "content_type": "image/jpeg", "data": base64.b64encode(JPEG).decode()}
CARMEN = "carmen@correo.example"


def test_declaration():
    op = get("chat.public.attachment")
    assert (op.kind, op.permission, op.input, op.output) == ("query", "chat.public", PublicAttachmentIn, AttachmentOut)
    assert op.ai_spec() == INTERNAL


def sent_photo() -> tuple[str, Attachment]:
    """The key of a conversation whose first message carries a photo, and that photo."""
    sent = Browser().send("Este color", email=CARMEN, attachments=[PHOTO])
    return sent.key, Attachment.objects.get()


def test_the_key_of_the_conversation_gets_its_file_on_any_device():
    key, photo = sent_photo()
    file = Browser(address="198.51.100.9").call("chat.public.attachment", {"key": key, "attachment_id": str(photo.id)})
    assert (file.filename, file.content_type, base64.b64decode(file.content_base64)) == ("color.jpg", "image/jpeg", JPEG)


def test_another_key_or_another_conversation_s_file_is_not_found():
    _key, photo = sent_photo()
    other = Browser().send("Otra", email="lucia@correo.example").key
    with pytest.raises(NotFound) as refused:
        Browser().call("chat.public.attachment", {"key": key_for(uuid.uuid7(), CARMEN), "attachment_id": str(photo.id)})
    assert refused.value.code == "chat.conversation_not_found"
    with pytest.raises(NotFound) as refused:
        Browser().call("chat.public.attachment", {"key": other, "attachment_id": str(photo.id)})
    assert refused.value.code == "chat.file_not_found"


def test_a_file_store_that_fails_says_so(monkeypatch):
    key, photo = sent_photo()

    def refuse(*args, **kwargs):
        raise OSError("the store is down")

    monkeypatch.setattr(storages["hub_files"], "open", refuse)
    with pytest.raises(OperationError) as refused:
        Browser().call("chat.public.attachment", {"key": key, "attachment_id": str(photo.id)})
    assert (refused.value.status, refused.value.code) == (503, "chat.file_unavailable")


def test_the_team_gets_the_file_of_any_conversation():
    op = get("chat.attachment.get")
    assert (op.kind, op.permission, op.input, op.output, is_tool(op)) == (
        "query", "chat.reply", AttachmentIn, AttachmentOut, True,
    )  # fmt: skip
    _key, photo = sent_photo()
    asked = {"conversation_id": str(photo.message.conversation_id), "attachment_id": str(photo.id)}

    file = run("chat.attachment.get", asked, team())

    assert (file.filename, file.content_type, base64.b64decode(file.content_base64)) == ("color.jpg", "image/jpeg", JPEG)


def test_the_team_does_not_get_a_file_of_another_conversation_or_one_gone():
    _key, photo = sent_photo()
    Browser().send("Otra", email="lucia@correo.example")
    other = Conversation.objects.exclude(pk=photo.message.conversation_id).get()
    with pytest.raises(NotFound) as refused:
        run("chat.attachment.get", {"conversation_id": str(other.id), "attachment_id": str(photo.id)}, team())
    assert refused.value.code == "chat.file_not_found"
    with pytest.raises(NotFound) as refused:
        run("chat.attachment.get", {"conversation_id": str(uuid.uuid7()), "attachment_id": str(photo.id)}, team())
    assert refused.value.code == "chat.conversation_not_found"
