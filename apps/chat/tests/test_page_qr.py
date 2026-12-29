"""The chat page's QR (CHAT-F04): its card, the source the common QR piece shows, prints and downloads as a PDF, and its
image, the PNG or SVG its window downloads; both open the address the settings show, on the host the request came by,
and speak the language of whoever asks."""

import base64
import json
from dataclasses import replace

import pytest
from django.test import RequestFactory
from django.utils import translation
from live.errors import PermissionDenied
from live.operations import INTERNAL, get

from apps.chat.schemas import NoIn
from apps.chat.schemas.page_qr import PageQrOut
from apps.printing.models import PrintJob
from base.assistant.tools import is_tool
from base.qr import QrFileIn
from base.schemas.qr_cards import QrCardsOut
from base.tests.qr_card_source import card_of, till
from base.tests.test_qr import expected_dark, png_dark, svg_dark

from .conftest import HOST, HUB_DB, A, ctx_for, named, run

pytestmark = HUB_DB

SOURCE = "chat.page.cards"
IMAGE = "chat.page.qr"


def reached(ctx=None):
    return replace(ctx or ctx_for(), request=RequestFactory().get("/api/qr_cards/page", HTTP_HOST=HOST))


def address() -> str:
    return run("chat.settings.get", ctx=reached()).page_url


def test_both_are_reads_of_the_settings_screen_and_only_the_image_is_a_tool():
    cards, image = get(SOURCE), get(IMAGE)
    assert (cards.kind, cards.permission, cards.input, cards.output) == ("query", "chat.manage", NoIn, QrCardsOut)
    assert (image.kind, image.permission, image.input, image.output) == ("query", "chat.manage", QrFileIn, PageQrOut)
    assert (cards.ai_spec(), is_tool(image)) == (INTERNAL, True)


def test_the_card_says_scan_to_write_to_us_under_the_business_s_name_and_opens_the_chat_page():
    named("Salón Aurora")
    answer = run(SOURCE, ctx=reached())
    assert answer.name == "Chat page QR code"
    assert [(card.scan, card.title, card.detail, card.url) for card in answer.cards] == [
        ("Scan to write to us", "Salón Aurora", None, address())
    ]
    assert address() == f"http://{HOST}/chat"


def test_a_business_without_a_name_has_its_card_titled_chat():
    named("")
    assert [card.title for card in run(SOURCE, ctx=reached()).cards] == ["Chat"]


def test_the_card_and_its_name_are_in_the_language_of_whoever_asks():
    named("")
    answer = run(SOURCE, ctx=reached(replace(ctx_for(), language="es")))
    assert answer.name == "QR de la página del chat"
    assert [(card.scan, card.title) for card in answer.cards] == [("Escanea para escribirnos", "Chat")]


def test_the_common_piece_prints_it_as_a_source():
    named("Salón Aurora")
    page = run("base.qr_card.page", {"source": SOURCE, "params": json.dumps({})}, reached()).html
    assert "Scan to write to us" in page
    assert "Salón Aurora" in page
    assert "<title>Chat page QR code</title>" in page


def test_the_card_sent_by_the_window_waits_in_the_queue_in_the_name_of_the_chat():
    named("Salón Aurora")
    till()
    run("base.qr_card.print", {"source": SOURCE}, reached())
    [job] = PrintJob.objects.all()
    assert (job.source_app, card_of(job)) == ("chat", {"title": "Salón Aurora", "scan": "Scan to write to us", "qr_data": address()})


@pytest.mark.parametrize("name", [SOURCE, IMAGE])
def test_whoever_cannot_change_the_chat_s_settings_does_not_get_it(name):
    with pytest.raises(PermissionDenied):
        run(name, ctx=reached(ctx_for("hub_employee")))


def test_the_image_is_the_chat_page_s_address_as_png_or_svg():
    png = run(IMAGE, {"format": "png"}, reached())
    assert (png.url, png.content_type, png.filename) == (address(), "image/png", f"chat-qr-{A.key}.png")
    assert png_dark(base64.b64decode(png.content_base64)) == expected_dark(address())
    svg = run(IMAGE, {"format": "svg"}, reached())
    assert (svg.url, svg.content_type, svg.filename) == (address(), "image/svg+xml", f"chat-qr-{A.key}.svg")
    assert svg_dark(base64.b64decode(svg.content_base64)) == expected_dark(address())


def test_the_image_is_a_png_unless_an_svg_is_asked_and_named_in_the_person_s_language():
    assert run(IMAGE, {}, reached()).filename == f"chat-qr-{A.key}.png"
    with translation.override("es"):
        assert run(IMAGE, {}, reached()).filename == f"qr-chat-{A.key}.png"
