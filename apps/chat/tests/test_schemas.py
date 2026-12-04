"""Chat's schemas: what the public page may send, refused by field before anything runs."""

import base64
import uuid

import pytest
from pydantic import ValidationError

from apps.chat.schemas import PublicAttachmentIn, PublicMessagesIn, PublicSendIn, SettingsIn


def send(**fields):
    return PublicSendIn.model_validate({"client_key": str(uuid.uuid4()), "text": "Hola", **fields})


def failed_fields(error: pytest.ExceptionInfo) -> set:
    return {tuple(item["loc"])[:1] for item in error.value.errors()}


def test_a_message_carries_its_text_its_files_and_its_key():
    data = send(key="k" * 43, attachments=[{"name": "foto.jpg", "content_type": "image/jpeg", "data": "aGk="}])
    assert (data.key, data.text, data.attachments[0].name) == ("k" * 43, "Hola", "foto.jpg")


def test_the_first_message_brings_the_name_and_email_trimmed():
    data = send(name="  Carmen Ruiz ", email=" carmen@correo.example ")
    assert (data.key, data.name, data.email) == ("", "Carmen Ruiz", "carmen@correo.example")


def test_an_email_that_is_no_address_is_refused_by_its_field():
    with pytest.raises(ValidationError) as error:
        send(name="Carmen", email="carmen")
    assert failed_fields(error) == {("email",)}


def test_a_message_without_text_nor_files_is_refused():
    with pytest.raises(ValidationError):
        send(text="   ")


def test_the_inbox_limits_of_a_chat_message_hold():
    six = [{"name": f"{n}.txt", "data": "aGk="} for n in range(6)]
    with pytest.raises(ValidationError) as error:
        send(attachments=six)
    assert failed_fields(error) == {("attachments",)}
    heavy = base64.b64encode(b"x" * (20 * 1024 * 1024 + 1)).decode()
    with pytest.raises(ValidationError):
        send(attachments=[{"name": "big.bin", "data": heavy}])


def test_a_robot_that_fills_the_hidden_field_is_refused():
    with pytest.raises(ValidationError):
        send(website="https://spam.example")
    assert "website" not in PublicSendIn.model_json_schema()["properties"]


def test_the_messages_are_read_by_pages_of_at_most_a_hundred():
    assert PublicMessagesIn.model_validate({"key": "k"}).limit == 50
    with pytest.raises(ValidationError):
        PublicMessagesIn.model_validate({"key": "k", "limit": 101})
    with pytest.raises(ValidationError):
        PublicMessagesIn.model_validate({"key": ""})


def test_a_file_is_asked_by_the_key_and_its_id():
    data = PublicAttachmentIn.model_validate({"key": "k", "attachment_id": "a1"})
    assert (data.key, data.attachment_id) == ("k", "a1")


def test_the_settings_change_only_what_is_sent():
    assert SettingsIn.model_validate({}).model_dump(exclude_unset=True) == {}
    assert SettingsIn.model_validate({"account": " Citas@Salon.example "}).account == "Citas@Salon.example"
    with pytest.raises(ValidationError):
        SettingsIn.model_validate({"account": "citas"})
    assert SettingsIn.model_validate({"website_button": False}).website_button is False
