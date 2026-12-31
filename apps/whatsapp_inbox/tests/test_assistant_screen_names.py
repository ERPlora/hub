"""Why the number cannot be connected from here, or why nothing can be sent, reaches the assistant's model as the
settings and the composer say it, never by the code."""

import pytest

from base.tests.screen_read import read_as


@pytest.mark.parametrize(
    ("code", "said"),
    [
        ("not_configured", "WhatsApp todavía no está disponible en ERPlora."),
        ("window_unavailable", "Todavía no se puede conectar el número desde aquí."),
        ("popups_blocked", "Todavía no se puede conectar el número desde aquí."),
    ],
)
def test_why_the_number_cannot_be_connected_reaches_the_model_as_the_settings_say_it(code, said):
    assert read_as("whatsapp_inbox.channel.prepare", {"reason": code}, "es") == {"reason": said}


@pytest.mark.parametrize(
    ("code", "said"),
    [
        ("not_connected", "WhatsApp no está conectado: conecta el número en Ajustes para enviar."),
        ("unconfigured", "Este Hub no llega a erplora.com, así que desde él no se puede enviar nada."),
    ],
)
def test_why_nothing_can_be_sent_reaches_the_model_as_the_composer_says_it(code, said):
    assert read_as("whatsapp_inbox.conversation.detail", {"send_blocked": code}, "es") == {"send_blocked": said}
