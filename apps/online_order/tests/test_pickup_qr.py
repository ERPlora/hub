"""The order-ahead address's QR (ONLINE_ORDER-F12): its card, the source the common QR piece prints, and its image, the
PNG or SVG the window downloads; both on the host the request came by and in the language of whoever asks."""

import base64
import json
from dataclasses import replace

import pytest
from django.test import RequestFactory
from django.utils import translation
from live.errors import PermissionDenied
from live.operations import INTERNAL, registry

from apps.printing.models import PrintJob
from base.tests.qr_card_source import card_of, till
from base.tests.test_qr import expected_dark, png_dark, svg_dark

from .conftest import HOST, HUB_DB, A, ctx_for, run

pytestmark = HUB_DB

SOURCE = "online_order.pickup.cards"
ADDRESS = f"http://{HOST}/p/{A.key}/order"


def reached(ctx=None):
    return replace(ctx or ctx_for(), request=RequestFactory().get("/api/qr_cards/page", HTTP_HOST=HOST))


def test_the_card_says_scan_to_order_for_pickup_and_opens_the_order_ahead_address():
    answer = run(SOURCE, ctx=reached())
    assert answer.name == "Order-ahead QR code"
    assert [(card.scan, card.title, card.detail, card.url) for card in answer.cards] == [
        ("Scan to order", "Pickup", None, ADDRESS)
    ]


def test_the_card_and_its_name_are_in_the_language_of_whoever_asks():
    answer = run(SOURCE, ctx=reached(replace(ctx_for(), language="es")))
    assert answer.name == "QR para encargar"
    assert [(card.scan, card.title) for card in answer.cards] == [("Escanea para pedir", "Para recoger")]


def test_the_common_piece_prints_it_as_a_source():
    page = run("base.qr_card.page", {"source": SOURCE, "params": json.dumps({})}, reached()).html
    assert "Scan to order" in page
    assert "<title>Order-ahead QR code</title>" in page


def test_the_card_sent_by_the_window_waits_in_the_queue_in_the_name_of_online_orders():
    till()
    run("base.qr_card.print", {"source": SOURCE}, reached())
    [job] = PrintJob.objects.all()
    assert (job.source_app, card_of(job)) == ("online_order", {"title": "Pickup", "scan": "Scan to order", "qr_data": ADDRESS})


def test_the_card_is_the_piece_s_source_alone_never_an_assistant_tool_nor_a_route():
    op = registry[SOURCE]
    assert (op.ai, op.expose_api) == (INTERNAL, False)


@pytest.mark.parametrize("name", [SOURCE, "online_order.pickup.qr"])
def test_whoever_cannot_change_the_settings_does_not_get_it(name):
    with pytest.raises(PermissionDenied):
        run(name, ctx=reached(ctx_for("hub_employee")))


def test_the_image_is_the_order_ahead_address_as_png_or_svg():
    png = run("online_order.pickup.qr", {"format": "png"}, reached())
    assert (png.url, png.content_type, png.filename) == (ADDRESS, "image/png", f"pickup-qr-{A.key}.png")
    assert png_dark(base64.b64decode(png.content_base64)) == expected_dark(ADDRESS)
    svg = run("online_order.pickup.qr", {"format": "svg"}, reached())
    assert (svg.url, svg.content_type, svg.filename) == (ADDRESS, "image/svg+xml", f"pickup-qr-{A.key}.svg")
    assert svg_dark(base64.b64decode(svg.content_base64)) == expected_dark(ADDRESS)


def test_the_image_is_a_png_unless_an_svg_is_asked_and_named_in_the_person_s_language():
    assert run("online_order.pickup.qr", {}, reached()).filename == f"pickup-qr-{A.key}.png"
    with translation.override("es"):
        assert run("online_order.pickup.qr", {}, reached()).filename == f"qr-encargos-{A.key}.png"
