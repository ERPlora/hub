"""The common QR piece's paper: the cards a source gives (what scanning does, its QR, its title and its detail), on
an A4 page three to a row with their dashed edge to cut them out, served as the page a screen frames and prints and
printed as the PDF it downloads, the same page. The source is a read named by the screen, with its own permission and
refusals; any other name is refused."""

import base64
import dataclasses
import re

import pydantic
import pytest
from django.test import Client
from live.errors import Conflict, OperationError, PermissionDenied
from live.operations import INTERNAL, get, registry

from base.qr import qr_image
from base.queries import qr_cards
from base.tenancy.tests.business import HOST, HUB_DB, A, in_business_a
from base.tests.framed_pages import keeps_its_text_size, turns_no_number_into_a_call
from base.tests.qr_card_source import SAMPLE, SEE, SOURCE, asked, owner, qr_source, run, url_of
from base.tests.routes import assert_bound, spa_routes

__all__ = ["in_business_a", "qr_source"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("qr_source")]

CARD = re.compile(r'<article class="qr-card">(.*?)</article>', re.S)


def text_of(card: str, part: str) -> str | None:
    found = re.search(rf'<p class="qr-card__{part}">(.*?)</p>', card, re.S)
    return found.group(1).strip() if found else None


def cards_of(page: str) -> list[tuple]:
    """The cards of a page as (scan, title, detail, QR image)."""
    return [
        (text_of(card, "scan"), text_of(card, "title"), text_of(card, "detail"), re.search(r'src="([^"]+)"', card).group(1))
        for card in CARD.findall(page)
    ]


def drawn(url: str) -> str:
    return "data:image/png;base64," + base64.b64encode(qr_image(url, "png")).decode("ascii")


def look_of(page: str) -> str:
    [look] = re.findall(r"<style>(.*?)</style>", page, re.S)
    return look


def printed(monkeypatch, data: dict, ctx=None) -> tuple[str, object]:
    """The page the PDF is printed from, and the operation's answer."""
    pages = []
    monkeypatch.setattr(qr_cards.pdf, "render_pdf", lambda page, **_: pages.append(page) or b"%PDF-1.7 cards")
    answer = run("base.qr_card.pdf", data, ctx)
    [page] = pages
    return page, answer


def test_the_page_has_each_card_of_its_source_in_its_order():
    page = run("base.qr_card.page", asked(2)).html
    assert cards_of(page) == [
        ("Scan to order", "Table 1", "Terrace", drawn(url_of(1))),
        ("Scan to order", "Table 2", None, drawn(url_of(2))),
    ]


def test_the_page_is_named_as_its_source_names_it_in_the_language_of_whoever_asks():
    page = run("base.qr_card.page", asked(), owner("es")).html
    assert re.search(r'<html lang="es">', page)
    assert re.search(r"<title>Sample QR codes</title>", page)


def test_the_pdf_is_printed_from_the_page_the_screen_frames_and_named_as_the_source_names_it(monkeypatch):
    page, answer = printed(monkeypatch, asked(3))
    assert page == run("base.qr_card.page", asked(3)).html
    assert (answer.filename, answer.content_type) == ("Sample QR codes.pdf", "application/pdf")
    assert base64.b64decode(answer.content_base64) == b"%PDF-1.7 cards"


def test_the_pdf_is_printed_for_real():
    assert base64.b64decode(run("base.qr_card.pdf", asked()).content_base64).startswith(b"%PDF-")


def test_a_server_that_cannot_print_says_so(monkeypatch):
    def no_libraries(*_, **__):
        raise OSError("cannot load library 'libpango'")

    monkeypatch.setattr(qr_cards.pdf, "render_pdf", no_libraries)
    with pytest.raises(OperationError) as refused:
        run("base.qr_card.pdf", asked(), owner("es"))
    assert (refused.value.code, refused.value.status) == ("base.pdf_unavailable", 503)
    assert str(refused.value.message) == "El PDF no se puede hacer ahora mismo. Inténtalo más tarde."


@pytest.mark.parametrize("name", ["base.qr_card.page", "base.qr_card.pdf"])
def test_the_source_s_refusal_reaches_whoever_asks_as_it_is(name):
    with pytest.raises(Conflict) as refused:
        run(name, asked(refuse=True))
    assert refused.value.code == "sample.no_qr"


@pytest.mark.parametrize("name", ["base.qr_card.page", "base.qr_card.pdf"])
def test_whoever_may_not_read_the_source_gets_no_cards(name):
    with pytest.raises(PermissionDenied):
        run(name, asked(), owner(without=frozenset({SEE})))


@pytest.mark.parametrize("source", ["sale.sale.list", "online_order.qr_code.regenerate", "nothing.at.all"])
@pytest.mark.parametrize("name", ["base.qr_card.page", "base.qr_card.pdf"])
def test_a_name_that_is_no_source_of_cards_is_refused_without_saying_which_are(name, source):
    with pytest.raises(PermissionDenied) as refused:
        run(name, {"source": source})
    assert refused.value.code == "base.qr_card_source_unknown"


@pytest.mark.parametrize("name", ["base.qr_card.page", "base.qr_card.pdf", "base.qr_card.print"])
def test_an_action_that_answers_cards_is_no_source_and_is_not_run(name, monkeypatch):
    ran = []
    action = dataclasses.replace(SAMPLE, name="base.qr_card.sample_action", kind="command", fn=lambda ctx, data: ran.append(data))
    monkeypatch.setitem(registry, action.name, action)
    with pytest.raises(PermissionDenied) as refused:
        run(name, {"source": action.name})
    assert (refused.value.code, ran) == ("base.qr_card_source_unknown", [])


def test_params_that_are_no_json_object_are_refused_by_field():
    op = get("base.qr_card.page")
    for params in ("[1]", "{"):
        with pytest.raises(pydantic.ValidationError) as refused:
            op.input.model_validate({"source": SOURCE, "params": params})
        assert [error["loc"][0] for error in refused.value.errors()] == ["params"]


def test_the_page_carries_the_sheet_s_look_in_itself_and_the_pdf_is_printed_with_it(monkeypatch):
    page, _ = printed(monkeypatch, asked())
    look = look_of(page)
    assert "size: A4" in look and "grid-template-columns: repeat(3, 1fr)" in look and "dashed" in look


def test_on_screen_the_sheet_keeps_the_margins_of_its_paper():
    look = look_of(run("base.qr_card.page", asked()).html)
    margin = re.search(r"@page \{ size: A4; margin: (\d+mm); \}", look).group(1)
    assert re.search(rf"@media screen \{{ \.qr-sheet \{{ padding: {margin}; \}} \}}", look)


def test_on_screen_a_lone_card_is_the_whole_sheet_and_on_paper_it_keeps_its_place():
    look = look_of(run("base.qr_card.page", asked()).html)
    screen = re.findall(r"@media screen \{(.*?)\} \}", look, re.S)
    lone = r"\.qr-sheet:has\(> \.qr-card:only-child\) \{ grid-template-columns: 1fr; width: 59mm; padding: 4mm;"
    assert any(re.search(lone, rules) for rules in screen)
    assert not re.search(lone, re.sub(r"@media screen \{.*?\} \}", "", look, flags=re.S))


def test_on_a_phone_the_sheet_keeps_its_text_at_the_size_written():
    assert keeps_its_text_size(look_of(run("base.qr_card.page", asked()).html))


def test_on_a_phone_no_number_of_the_sheet_is_a_call():
    assert turns_no_number_into_a_call(run("base.qr_card.page", asked()).html)


def test_the_page_the_pdf_and_the_print_are_the_screens_own_and_never_assistant_tools():
    assert {registry[name].ai for name in ("base.qr_card.page", "base.qr_card.pdf", "base.qr_card.print")} == {INTERNAL}


#: The piece's routes: the page and the PDF are reads, the receipt printer a command.
QR_CARD_ROUTES = {
    ("GET", "/qr_cards/page", "base.qr_card.page"),
    ("GET", "/qr_cards/pdf", "base.qr_card.pdf"),
    ("POST", "/qr_cards/print", "base.qr_card.print"),
}


def test_base_binds_the_page_and_the_pdf_as_reads_and_the_print_as_a_command_and_the_spa_s_map_names_them():
    for route in QR_CARD_ROUTES:
        assert_bound(*route)
    assert spa_routes("base.qr_card.") == QR_CARD_ROUTES


def test_the_page_s_route_answers_the_page_framed_only_by_the_hub(client: Client, make_user, monkeypatch):
    client.force_login(make_user("saas:41", host=A.key, role="hub_admin", email="ana@bar.example"))
    monkeypatch.setattr(registry[SOURCE], "permission", None)
    response = client.get("/api/qr_cards/page", asked(), HTTP_HOST=HOST)
    assert response.status_code == 200, response.content
    assert (response["Content-Type"], response["X-Frame-Options"]) == ("text/html; charset=utf-8", "SAMEORIGIN")
    assert [title for _, title, _, _ in cards_of(response.content.decode())] == ["Table 1"]
