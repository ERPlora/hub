"""Chat's schemas: the settings, and what the public page may send, refused by field before anything runs."""

import base64
import uuid

import pytest
from pydantic import ValidationError

from apps.chat.schemas import SettingsIn
from apps.chat.schemas.messages import AttachmentIn, MessagesIn
from apps.chat.schemas.public import PublicAttachmentIn, PublicMessagesIn, PublicSendIn
from base.public_recaptcha import RecaptchaIn


def send(**fields):
    return PublicSendIn.model_validate({"client_key": str(uuid.uuid4()), "text": "Hola", **fields})


def failed_fields(error: pytest.ExceptionInfo) -> set:
    return {tuple(item["loc"])[:1] for item in error.value.errors()}


def test_a_message_is_a_send_reCAPTCHA_assesses():
    assert issubclass(PublicSendIn, RecaptchaIn)


def test_the_first_message_brings_the_email_trimmed_and_no_name():
    data = send(email=" carmen@correo.example ")
    assert (data.key, data.email) == ("", "carmen@correo.example")
    assert "name" not in PublicSendIn.model_json_schema()["properties"]


def test_the_next_ones_carry_their_conversation_s_key_trimmed_and_never_a_long_one():
    assert send(key=" " + "k" * 43 + " ").key == "k" * 43
    with pytest.raises(ValidationError) as error:
        send(key="k" * 65)
    assert failed_fields(error) == {("key",)}


def test_an_email_that_is_no_address_is_refused_by_its_field():
    with pytest.raises(ValidationError) as error:
        send(email="carmen")
    assert failed_fields(error) == {("email",)}


def test_a_message_without_text_nor_files_is_refused():
    with pytest.raises(ValidationError):
        send(text="   ")


def test_a_message_carries_photos_and_files():
    data = send(attachments=[{"name": " foto.jpg ", "content_type": "image/jpeg", "data": "aGk="}])
    assert (data.attachments[0].name, data.attachments[0].content_type) == ("foto.jpg", "image/jpeg")


def test_up_to_five_files_and_twenty_megabytes_in_all():
    six = [{"name": f"{n}.txt", "data": "aGk="} for n in range(6)]
    with pytest.raises(ValidationError) as error:
        send(attachments=six)
    assert failed_fields(error) == {("attachments",)}
    heavy = base64.b64encode(b"x" * (20 * 1024 * 1024 + 1)).decode()
    with pytest.raises(ValidationError) as error:
        send(attachments=[{"name": "big.bin", "data": heavy}])
    assert failed_fields(error) == {("attachments",)}


def test_a_file_that_is_not_base64_is_refused():
    with pytest.raises(ValidationError) as error:
        send(attachments=[{"name": "foto.jpg", "data": "not base64!"}])
    assert failed_fields(error) == {("attachments",)}


def test_a_robot_that_fills_the_hidden_field_is_refused():
    with pytest.raises(ValidationError):
        send(website="https://spam.example")
    assert "website" not in PublicSendIn.model_json_schema()["properties"]


def test_the_messages_are_read_by_pages_of_at_most_a_hundred():
    conversation = str(uuid.uuid7())
    assert MessagesIn.model_validate({"conversation_id": conversation}).limit == 50
    with pytest.raises(ValidationError):
        MessagesIn.model_validate({"conversation_id": conversation, "limit": 101})


def test_the_page_reads_its_messages_by_the_conversation_s_key_by_pages_of_at_most_a_hundred():
    assert PublicMessagesIn.model_validate({"key": "k" * 43}).limit == 50
    with pytest.raises(ValidationError):
        PublicMessagesIn.model_validate({"key": "k" * 43, "limit": 101})
    with pytest.raises(ValidationError) as error:
        PublicMessagesIn.model_validate({"key": "  "})
    assert failed_fields(error) == {("key",)}


def test_a_file_is_asked_by_its_conversation_and_its_id():
    conversation, attachment = uuid.uuid7(), uuid.uuid7()
    data = AttachmentIn.model_validate({"conversation_id": str(conversation), "attachment_id": str(attachment)})
    assert (data.conversation_id, data.attachment_id) == (conversation, attachment)
    public = PublicAttachmentIn.model_validate({"key": "k" * 43, "attachment_id": str(attachment)})
    assert (public.key, public.attachment_id) == ("k" * 43, attachment)


def test_the_settings_change_only_what_is_sent():
    assert SettingsIn.model_validate({}).model_dump(exclude_unset=True) == {}
    assert SettingsIn.model_validate({"open": False}).open is False
    assert SettingsIn.model_validate({"website_button": False}).website_button is False
