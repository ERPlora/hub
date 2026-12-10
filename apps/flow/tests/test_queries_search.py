"""The list's search finds an automation by the words its screens say it with, in the reader's language: its name, the
event that starts it as its row says it, and what its steps do as the editor titles them. The internal names of the
event and the actions, which no screen shows, find nothing."""

import pytest

from apps.flow.services.flow_document import refresh_search_text
from base.tenancy.context import use_hub

from .conftest import HUB_DB, B, ctx_for, make_flow, run

pytestmark = HUB_DB

BOOKING = "WhatsApp → cita reservada"
REMINDER = "Avisar a la clienta"
NOTIFY = {"id": "s1", "kind": "command", "operation": "whatsapp_inbox.message.notify", "params": {}}


def automation(name: str, **fields) -> None:
    """One automation as saving it leaves it, with what it keeps to be searched."""
    flow = make_flow(name, **fields)
    refresh_search_text(flow)
    flow.save(update_fields=["search_text"])


def found(text: str, language: str = "es", **context) -> list[str]:
    page = run("flow.flow.list", {"search": text, "sort": "name"}, ctx=ctx_for(language=language, **context))
    return [row.name for row in page.rows]


@pytest.fixture(autouse=True)
def automations():
    automation(BOOKING, trigger_event="whatsapp_inbox.message.received", steps=[], grants=[])
    automation(
        REMINDER,
        trigger_event="appointment.appointment.confirmed",
        steps=[dict(NOTIFY)],
        grants=["whatsapp_inbox.message.notify"],
    )


@pytest.mark.parametrize("text", ["mensaje", "entra un mensaje", "Cuando entra un mensaje de WhatsApp", "MENSAJE"])
def test_the_event_is_found_by_the_words_of_its_row(text):
    assert found(text) == [BOOKING]


@pytest.mark.parametrize("text", ["enviar un whatsapp", "Enviar un WhatsApp a un cliente"])
def test_an_action_is_found_by_the_words_of_its_step(text):
    assert found(text) == [REMINDER]


@pytest.mark.parametrize(
    "text", ["message", "whatsapp_inbox.message.received", "notify", "whatsapp_inbox.message.notify", "appointment"]
)
def test_the_internal_names_find_nothing(text):
    assert found(text) == []


def test_the_words_are_the_readers_language():
    assert found("a WhatsApp message comes in", "en") == [BOOKING]
    assert found("send a whatsapp", "en") == [REMINDER]
    assert found("mensaje", "en") == []


def test_the_name_and_the_words_find_together_ignoring_accents():
    # «cita» is in the first one's name and in the second one's event, «se confirma una cita».
    assert found("CITA") == [REMINDER, BOOKING]
    assert found("se confirmá") == [REMINDER]


def test_a_call_is_found_by_its_host_and_an_assistant_step_by_its_actions():
    automation("Llamada", steps=[{"id": "s1", "kind": "http", "url": "https://api.example.com/hook"}], grants=[])
    automation(
        "Asistente",
        steps=[{"id": "s1", "kind": "assistant", "prompt": "Revisa el día", "tools": ["task.task.create"]}],
        grants=[],
    )
    assert found("api.example.com") == ["Llamada"]
    assert found("crear una tarea") == ["Asistente"]
    assert found("revisa el día") == ["Asistente"]


def test_another_business_automations_are_never_found(hub_b):
    with use_hub(hub_b):
        automation("Otro negocio: mensajes", trigger_event="whatsapp_inbox.message.received", steps=[], grants=[])
    assert found("mensaje") == [BOOKING]
    with use_hub(hub_b):
        assert found("mensaje", scope=B) == ["Otro negocio: mensajes"]


def test_a_condition_is_found_by_the_words_of_its_value_never_as_it_is_kept():
    condition = {"id": "c1", "kind": "condition", "when": {"input.direction": {"eq": "inbound"}}}
    automation("Contestar", trigger_event="whatsapp_inbox.message.received", steps=[condition], grants=[])
    assert found("igual a del cliente") == ["Contestar"]
    assert found("inbound") == []
