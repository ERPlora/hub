"""The messages signed with the name of whoever writes them (WHATSAPP_INBOX-F40): what goes out with the setting on.
``respx`` is the transport to erplora.com only."""

import json

import pytest
import respx
from django.utils import translation
from live.errors import InvalidPayload
from live.operations import get

from apps.whatsapp_inbox.models.conversations import Message
from apps.whatsapp_inbox.tests.conftest import HUB_DB, answering, ctx_for, key, ready, run, send, stored
from base.assistant import tools
from base.models.profile import Profile
from base.tests import card_turn

pytestmark = HUB_DB


@pytest.fixture
def luis(make_user):
    return ctx_for("hub_employee", actor=make_user("luis", first_name="Luis", last_name="Gil"))


@pytest.fixture
def signing():
    run("whatsapp_inbox.settings.update", {"sign_messages": True})


def body_sent(route) -> dict:
    return json.loads(route.calls.last.request.content)


# ── What a person writes in the inbox ──


@respx.mock
def test_off_from_the_start_a_message_goes_out_as_it_was_written(delivered, luis):
    c = ready()
    route = answering()
    out = delivered(lambda: send({"id": str(c.id), "text": "Hola"}, luis))
    assert (body_sent(route)["text"], stored(out).body) == ("Hola", "Hola")


@respx.mock
def test_on_the_customer_reads_the_name_in_bold_over_the_message(delivered, luis, signing):
    c = ready()
    route = answering()
    out = delivered(lambda: send({"id": str(c.id), "text": "Sí, **mañana** a las 10"}, luis))
    assert body_sent(route)["text"] == "*Luis Gil*\nSí, *mañana* a las 10"
    assert stored(out).body == "*Luis Gil*\nSí, *mañana* a las 10"


@respx.mock
def test_the_name_is_the_one_the_hub_shows_for_the_person(delivered, luis, signing):
    Profile.objects.create(username="luis", first_name="Lu*is", last_name="el del *corte*")
    c = ready()
    route = answering()
    delivered(lambda: send({"id": str(c.id), "text": "Hola"}, luis))
    assert body_sent(route)["text"] == "*Luis el del corte*\nHola"


@respx.mock
def test_a_name_with_nothing_left_to_show_signs_nothing(delivered, luis, signing):
    Profile.objects.create(username="luis", first_name="***", last_name="")
    c = ready()
    route = answering()
    delivered(lambda: send({"id": str(c.id), "text": "Hola"}, luis))
    assert body_sent(route)["text"] == "Hola"


@respx.mock
def test_sent_again_with_the_same_key_or_handed_over_again_it_is_signed_once(delivered, luis, signing):
    c = ready()
    route = answering(503, {"error": {"code": "whatsapp.meta_unavailable", "message": "x"}})
    payload = {"id": str(c.id), "text": "Hola", "client_message_id": key()}
    first = delivered(lambda: send(payload, luis))
    assert delivered(lambda: send(payload, luis)).body == first.body == "*Luis Gil*\nHola"
    delivered(lambda: run("whatsapp_inbox.message.retry", {"id": str(first.id)}, luis))
    assert route.call_count == 2
    assert body_sent(route)["text"] == "*Luis Gil*\nHola"


def test_the_name_counts_in_what_whatsapp_takes(luis, signing):
    c = ready()
    with translation.override("es"), pytest.raises(InvalidPayload) as excinfo:
        send({"id": str(c.id), "text": "a" * 4086}, luis)
    said = "Con tu nombre delante, el mensaje puede tener hasta 4085 caracteres: acórtalo."
    assert (excinfo.value.message, excinfo.value.fields) == (said, {"text": said})
    assert not Message.objects.filter(direction="outbound").exists()


@respx.mock
def test_the_longest_message_that_fits_with_the_name_goes_out(delivered, luis, signing):
    c = ready()
    route = answering()
    delivered(lambda: send({"id": str(c.id), "text": "a" * 4085}, luis))
    assert len(body_sent(route)["text"]) == 4096


# ── What no person writes in the inbox ──


@respx.mock
def test_what_the_assistant_sends_for_a_person_is_not_signed(delivered, luis, signing):
    c = ready()
    route = answering()
    payload = {"id": str(c.id), "text": "Hola", "client_message_id": key()}
    outcome = delivered(lambda: tools.run(luis, get("whatsapp_inbox.message.send"), json.dumps(payload)))
    assert (outcome.outcome, body_sent(route)["text"]) == ("ok", "Hola")


@respx.mock
def test_a_message_the_assistant_sends_with_the_person_s_yes_to_its_card_is_not_signed(delivered, luis, signing):
    c = ready()
    route = answering()
    asked = card_turn.call("whatsapp_inbox.message.send", {"id": str(c.id), "text": "Hola", "client_message_id": key()})
    said = "responde a Ana: Hola"
    drawn = card_turn.turn(luis, asked, said=said)
    assert drawn["confirm"] is not None and route.call_count == 0
    yes = {"call_id": "c1", "accepted": True, "typed": drawn["confirm"]["confirm_word"]}
    done = delivered(lambda: card_turn.turn(luis, drawn["pending"][0], said=said, decision=yes))
    assert [(ran["name"], ran["outcome"]) for ran in done["executed"]] == [("whatsapp_inbox.message.send", "ok")]
    assert body_sent(route)["text"] == "Hola"


@respx.mock
def test_what_no_person_sends_is_not_signed(delivered, signing):
    c = ready()
    route = answering()
    delivered(lambda: send({"id": str(c.id), "text": "Hola"}, ctx_for(actor="api_key:1")))
    assert body_sent(route)["text"] == "Hola"


@respx.mock
def test_an_automatic_notice_is_not_signed_whoever_runs_it(delivered, luis, signing):
    ready()
    route = answering()
    delivered(lambda: run("whatsapp_inbox.message.notify", {"phone": "+34600111222", "text": "Hola"}, luis))
    assert body_sent(route)["text"] == "Hola"


@respx.mock
def test_a_template_is_not_signed(delivered, luis, signing):
    c = ready()
    answering()
    wanted = {"name": "recordatorio", "variables": ["Ana", "lunes"]}
    out = delivered(lambda: send({"id": str(c.id), "template": wanted}, luis))
    assert stored(out).body == "Hola Ana, te esperamos el lunes."
