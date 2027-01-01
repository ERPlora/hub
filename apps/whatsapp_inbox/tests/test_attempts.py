"""A write sent again with its key, the answer of the first lost on its way (WHATSAPP_INBOX-F32, F33, F36): the retry
gets what the first kept and nothing more leaves. A message's key with another text, template or values is another
message: refused, never answered with the earlier one as if it were the new one."""

import pytest
import respx
from django.utils import translation
from live.errors import Conflict

from apps.whatsapp_inbox.models.conversations import Message, Note
from apps.whatsapp_inbox.services.attempts import KEY_REUSED
from base.tests.sent_twice import sent_twice

from .conftest import HUB_DB, answering, conv, ctx_for, events, key, ready, receive, run, send

pytestmark = HUB_DB
KEY = "note-0190c5a0-0001"
REMINDER = {"name": "recordatorio", "variables": ["Ana", "viernes"]}
#: The reminder's text once filled in with ``REMINDER``'s values.
REMINDER_TEXT = "Hola Ana, te esperamos el viernes."


@pytest.fixture
def conversation():
    receive("wamid.1", contact_name="Ana")
    return conv()


def note(conversation, text="Call her after five", **more):
    return run("whatsapp_inbox.note.add", {"id": str(conversation.id), "text": text, **more})


def test_a_note_sent_again_by_the_same_attempt_gets_the_note_it_added(conversation):
    first, again = sent_twice("whatsapp_inbox.note.add", lambda **key: note(conversation, **key), KEY)
    assert (again.id, again.text) == (first.id, "Call her after five")
    assert Note.objects.count() == 1
    assert [told["id"] for told in events("whatsapp_inbox.note.added")] == [str(first.id)]


# ── A message ──


def reused_in(language: str) -> str:
    with translation.override(language):
        return str(KEY_REUSED)


@respx.mock
@pytest.mark.parametrize(
    ("first", "then"),
    [
        ({"text": "Cerramos a las 2"}, {"text": "Y vendemos champú"}),
        ({"text": REMINDER_TEXT}, {"template": REMINDER}),
        ({"template": REMINDER}, {"text": REMINDER_TEXT}),
        ({"template": REMINDER}, {"template": {**REMINDER, "variables": ["Ana", "sábado"]}}),
        ({"template": REMINDER}, {"template": {**REMINDER, "language": "en"}}),
        ({"template": REMINDER}, {"template": {**REMINDER, "name": "promo"}}),
    ],
    ids=["another text", "a template after a text", "a text after a template", "another value", "another language", "another template"],
)
def test_a_message_s_key_with_another_message_is_refused_in_its_language_and_only_the_first_leaves(delivered, first, then):
    c = ready()
    route = answering()
    k, spanish = key(), ctx_for(language="es")
    delivered(lambda: send({"id": str(c.id), "client_message_id": k, **first}, spanish))

    with pytest.raises(Conflict) as refused:
        delivered(lambda: send({"id": str(c.id), "client_message_id": k, **then}, spanish))

    assert (refused.value.code, refused.value.message) == ("whatsapp_inbox.attempt_key_reused", reused_in("es"))
    assert Message.objects.filter(direction="outbound").count() == 1
    assert route.call_count == 1
    assert len(events("whatsapp_inbox.message.sent")) == 1


@respx.mock
@pytest.mark.parametrize(
    ("first", "again"),
    [
        ({"text": "Cerramos a las 2"}, {"text": "Cerramos a las 2"}),
        ({"template": REMINDER}, {"template": REMINDER}),
        ({"template": REMINDER}, {"template": {**REMINDER, "language": "es"}}),
        ({"template": {**REMINDER, "language": ""}}, {"template": {**REMINDER, "language": ""}}),
    ],
    ids=["a text", "a template", "a template, now naming the language it went in", "a template with its language left blank"],
)
def test_the_same_message_sent_again_with_its_key_gets_the_one_kept_and_leaves_once(delivered, first, again):
    c = ready()
    route = answering()
    k = key()
    kept = delivered(lambda: send({"id": str(c.id), "client_message_id": k, **first}))
    retried = delivered(lambda: send({"id": str(c.id), "client_message_id": k, **again}))
    assert retried.id == kept.id
    assert Message.objects.filter(direction="outbound").count() == 1
    assert route.call_count == 1


@respx.mock
def test_a_reply_signed_with_the_writer_s_name_sent_again_by_her_is_the_same_message(delivered, make_user):
    c = ready()
    run("whatsapp_inbox.settings.update", {"sign_messages": True})
    luis = ctx_for("hub_employee", actor=make_user("luis", first_name="Luis", last_name="Gil"))
    answering()
    k = key()
    kept = delivered(lambda: send({"id": str(c.id), "text": "Hola", "client_message_id": k}, luis))
    retried = delivered(lambda: send({"id": str(c.id), "text": "Hola", "client_message_id": k}, luis))
    assert (retried.id, retried.body) == (kept.id, "*Luis Gil*\nHola")
    assert Message.objects.filter(direction="outbound").count() == 1
