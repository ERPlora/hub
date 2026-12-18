"""The QR of the menus' public page (COMBO-F18): the page's address on the host the request came by, as the PNG to print
or the SVG to scale its window downloads, and as its card, the source the common QR piece prints."""

import base64
import json
from dataclasses import replace

import pytest
from django.test import RequestFactory
from django.utils import translation
from live.errors import PermissionDenied

from apps.printing.models import PrintJob
from base.tenancy.context import use_hub
from base.tests.qr_card_source import card_of, till
from base.tests.test_qr import expected_dark, png_dark, svg_dark

from .conftest import HOST, HUB_DB, A, B, ctx_for, run

pytestmark = HUB_DB

PAGE = f"http://{HOST}/p/{A.key}/menu"
SOURCE = "combo.qr.cards"


def reached(ctx):
    return replace(ctx, request=RequestFactory().get("/api/combo/qr", HTTP_HOST=HOST))


def test_the_qr_opens_the_menus_page_as_png_or_svg():
    png = run("combo.qr.get", {"format": "png"}, reached(ctx_for("hub_employee")))
    assert (png.url, png.content_type, png.filename) == (PAGE, "image/png", f"menu-qr-{A.key}.png")
    assert png_dark(base64.b64decode(png.content_base64)) == expected_dark(PAGE)
    svg = run("combo.qr.get", {"format": "svg"}, reached(ctx_for()))
    assert (svg.url, svg.content_type, svg.filename) == (PAGE, "image/svg+xml", f"menu-qr-{A.key}.svg")
    assert svg_dark(base64.b64decode(svg.content_base64)) == expected_dark(PAGE)


def test_the_qr_comes_as_a_png_unless_an_svg_is_asked():
    assert run("combo.qr.get", {}, reached(ctx_for())).filename == f"menu-qr-{A.key}.png"


def test_the_qr_s_file_is_named_in_the_language_of_whoever_downloads_it():
    with translation.override("es"):
        assert run("combo.qr.get", {}, reached(ctx_for())).filename == f"qr-menus-{A.key}.png"


def test_each_business_gets_the_qr_of_its_own_page(hub_b):
    with use_hub(hub_b):
        other = run("combo.qr.get", {"format": "svg"}, ctx_for(scope=B))
    assert other.filename == f"menu-qr-{B.key}.svg"
    assert other.url.endswith(f"/p/{B.key}/menu")
    assert svg_dark(base64.b64decode(other.content_base64)) == expected_dark(other.url)


def test_only_who_may_see_the_menus_gets_their_qr():
    with pytest.raises(PermissionDenied):
        run("combo.qr.get", {"format": "png"}, reached(ctx_for(permissions={"combo.public"})))


def test_the_card_says_scan_to_see_our_menus_and_opens_the_menus_page():
    answer = run(SOURCE, {}, reached(ctx_for("hub_employee")))
    assert answer.name == "Menus page QR code"
    assert [(card.scan, card.title, card.detail, card.url) for card in answer.cards] == [
        ("Scan to see our menus", "Menus", None, PAGE)
    ]


def test_the_card_and_its_name_are_in_the_language_of_whoever_asks():
    answer = run(SOURCE, {}, reached(replace(ctx_for(), language="es")))
    assert answer.name == "QR de la página de los menús"
    assert [(card.scan, card.title) for card in answer.cards] == [("Escanea para ver nuestros menús", "Menús")]


def test_the_common_piece_prints_it_as_a_source():
    page = run("base.qr_card.page", {"source": SOURCE, "params": json.dumps({})}, reached(ctx_for())).html
    assert "Scan to see our menus" in page
    assert "<title>Menus page QR code</title>" in page


def test_only_who_may_see_the_menus_gets_their_card():
    with pytest.raises(PermissionDenied):
        run(SOURCE, {}, reached(ctx_for(permissions={"combo.public"})))


def test_the_card_sent_by_the_window_waits_in_the_queue_in_the_name_of_menus():
    till()
    run("base.qr_card.print", {"source": SOURCE}, reached(ctx_for()))
    [job] = PrintJob.objects.all()
    assert (job.source_app, card_of(job)) == ("combo", {"title": "Menus", "scan": "Scan to see our menus", "qr_data": PAGE})
