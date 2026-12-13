"""A photo or a file of a chat conversation, brought from the business's file store for the device that holds it."""

import base64
import uuid

import pytest
from django.core.files.storage import storages
from live.errors import NotFound, OperationError
from live.operations import INTERNAL, get

from apps.chat.models import Attachment
from apps.chat.schemas.public import PublicAttachmentIn, PublicAttachmentOut

from .conftest import HUB_DB, Browser

pytestmark = [HUB_DB, pytest.mark.usefixtures("hub_files")]

JPEG = b"\xff\xd8JPG"
PHOTO = {"name": "color.jpg", "content_type": "image/jpeg", "data": base64.b64encode(JPEG).decode()}


def test_declaration():
    op = get("chat.public.attachment")
    assert (op.kind, op.permission, op.input, op.output) == ("query", "chat.public", PublicAttachmentIn, PublicAttachmentOut)
    assert op.ai_spec() == INTERNAL


def sent_photo() -> tuple[Browser, dict]:
    browser = Browser()
    sent = browser.send("Este color", email="carmen@correo.example", attachments=[PHOTO])
    return browser, {"conversation_id": str(sent.conversation_id), "attachment_id": str(Attachment.objects.get().id)}


def test_the_device_that_holds_the_conversation_gets_its_file():
    browser, asked = sent_photo()
    file = browser.call("chat.public.attachment", asked)
    assert (file.filename, file.content_type, base64.b64decode(file.content_base64)) == ("color.jpg", "image/jpeg", JPEG)


def test_another_device_or_another_conversation_s_file_is_not_found():
    browser, asked = sent_photo()
    with pytest.raises(NotFound):
        Browser(address="198.51.100.9").call("chat.public.attachment", asked)
    other = browser.send("Otra", email="carmen@correo.example")
    with pytest.raises(NotFound):
        browser.call("chat.public.attachment", {**asked, "conversation_id": str(other.conversation_id)})
    with pytest.raises(NotFound):
        browser.call("chat.public.attachment", {**asked, "attachment_id": str(uuid.uuid7())})


def test_a_file_store_that_fails_says_so(monkeypatch):
    browser, asked = sent_photo()

    def refuse(*args, **kwargs):
        raise OSError("the store is down")

    monkeypatch.setattr(storages["hub_files"], "open", refuse)
    with pytest.raises(OperationError) as refused:
        browser.call("chat.public.attachment", asked)
    assert (refused.value.status, refused.value.code) == (503, "chat.file_unavailable")
