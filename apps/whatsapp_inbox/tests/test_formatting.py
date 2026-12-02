"""The text that leaves for WhatsApp in WhatsApp's own marks: the assistant writes Markdown, and WhatsApp paints a bold
between single asterisks, never between two."""

import pytest

from apps.whatsapp_inbox.formatting import whatsapp_text


def test_markdown_bold_becomes_whatsapp_bold():
    written = "Listo, te he reservado **Corte de hombre** el **viernes 4 de diciembre a las 10:00**."
    assert whatsapp_text(written) == "Listo, te he reservado *Corte de hombre* el *viernes 4 de diciembre a las 10:00*."


def test_markdown_strikethrough_becomes_whatsapp_strikethrough():
    assert whatsapp_text("Se ha movido del ~~viernes~~ al sábado.") == "Se ha movido del ~viernes~ al sábado."


@pytest.mark.parametrize(
    ("written", "sent"),
    [
        ("## Tu cita\nViernes a las 10:00", "*Tu cita*\nViernes a las 10:00"),
        ("# **Tu cita** #", "*Tu cita*"),
    ],
)
def test_a_markdown_heading_becomes_a_bold_line(written, sent):
    assert whatsapp_text(written) == sent


@pytest.mark.parametrize(
    "written",
    [
        "¡Gracias por escribirnos! Miro la agenda y te contesto ahora mismo.",
        "*Corte* _con lavado_ ~sin barba~ `10:00`",
        "Huecos libres:\n1. 10:00\n2. 11:30\n- Con Marta\n* Con Luis\n> Llega 5 minutos antes",
        "#1 en ventas, 2 * 3 = 6 y ** sueltos **",
    ],
)
def test_what_whatsapp_already_paints_and_plain_text_go_as_written(written):
    assert whatsapp_text(written) == written


def test_a_message_with_no_text_has_none_to_convert():
    assert whatsapp_text(None) is None
