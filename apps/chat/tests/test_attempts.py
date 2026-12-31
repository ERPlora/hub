"""A message sent again with its key (CHAT-F06, CHAT-F08): the same message, its answer lost on its way, gets the one
the first try kept; another text or other files with that key are another message, refused instead of answered with
the earlier one as if it were the new one."""

import base64
import dataclasses
import uuid

import pytest
from django.utils import translation
from live.errors import Conflict

from apps.chat import events
from apps.chat.models import Message
from apps.chat.services.attempts import KEY_REUSED

from .conftest import HUB_DB, Browser, conversation, run, team
from .conftest import events as recorded

pytestmark = HUB_DB

CARMEN = "carmen@correo.example"
PHOTO = {"name": "image.jpg", "content_type": "image/jpeg", "data": base64.b64encode(b"\xff\xd8JPG").decode()}
OTHER_PHOTO = {**PHOTO, "data": base64.b64encode(b"\xff\xd8OTHER JPG").decode()}


def reused_in(language: str) -> str:
    with translation.override(language):
        return str(KEY_REUSED)


# The team's answer


def answer(chat, text: str, key: str, **fields):
    payload = {"conversation_id": str(chat.id), "text": text, "client_key": key, **fields}
    return run("chat.message.send", payload, dataclasses.replace(team(), language="es"))


@pytest.mark.parametrize(
    ("first", "then"),
    [
        ({"text": "We close at 2 pm on Sundays."}, {"text": "And yes, we sell hair products."}),
        ({"text": "Here it is", "attachments": [PHOTO]}, {"text": "Here it is"}),
        ({"text": "Here it is", "attachments": [PHOTO]}, {"text": "Here it is", "attachments": [OTHER_PHOTO]}),
    ],
    ids=["another text", "without its file", "another photo of the same name"],
)
@pytest.mark.usefixtures("hub_files")
def test_the_team_s_key_with_another_answer_is_refused_in_its_language_and_keeps_only_the_first(first, then):
    chat, key = conversation(), str(uuid.uuid4())
    answer(chat, key=key, **first)

    with pytest.raises(Conflict) as refused:
        answer(chat, key=key, **then)

    assert (refused.value.code, refused.value.message) == ("chat.attempt_key_reused", reused_in("es"))
    assert Message.objects.count() == 1
    assert len(recorded(events.MESSAGE_SENT)) == 1
    chat.refresh_from_db()
    assert chat.replies_in_a_row == 1


@pytest.mark.usefixtures("hub_files")
def test_the_same_answer_with_its_files_is_given_again():
    chat, key = conversation(), str(uuid.uuid4())
    first = answer(chat, "Here it is", key, attachments=[PHOTO])
    again = answer(chat, "Here it is", key, attachments=[PHOTO])
    assert again.id == first.id
    assert Message.objects.count() == 1


# The customer's message on the chat page


def test_the_page_s_key_with_another_message_is_refused_in_the_visitor_s_language():
    browser, key = Browser(language="es"), str(uuid.uuid4())
    browser.call("chat.public.send", {"text": "¿Abrís el domingo?", "email": CARMEN, "client_key": key})

    with pytest.raises(Conflict) as refused:
        browser.call("chat.public.send", {"text": "¿Y vendéis champú?", "email": CARMEN, "client_key": key})

    assert (refused.value.code, refused.value.message) == ("chat.attempt_key_reused", reused_in("es"))
    assert Message.objects.count() == 1
    assert len(recorded(events.MESSAGE_RECEIVED)) == 1


@pytest.mark.usefixtures("hub_files")
def test_the_same_message_of_the_page_with_its_files_is_given_again():
    browser, key = Browser(), str(uuid.uuid4())
    payload = {"text": "This colour", "email": CARMEN, "attachments": [PHOTO], "client_key": key}
    first = browser.call("chat.public.send", payload)
    again = browser.call("chat.public.send", payload)
    assert (again.key, again.message.id) == (first.key, first.message.id)
    assert Message.objects.count() == 1
