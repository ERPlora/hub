"""The tables' QR cards on A4, as one PDF and as the page the screen frames and prints: a card per table with a QR, in
the floor plan's order, each with what scanning does, the QR of its page, the table and its zone; only the tables asked
for, or every one; in the language of whoever asks for it."""

import base64
import json
import re
from dataclasses import replace

import pytest
from live import assistant as shared
from live.errors import OperationError, PermissionDenied
from live.operations import INTERNAL, registry

from apps.online_order.queries import qr_cards
from base.qr import qr_image
from base.tenancy.context import use_hub

from .conftest import HUB_DB, B, ctx_for, make_table, make_zone, run

pytestmark = HUB_DB

CARD = re.compile(r'<article class="qr-card">(.*?)</article>', re.S)


def regenerate(table, ctx=None) -> str:
    return run("online_order.qr_code.regenerate", {"id": str(table.id)}, ctx).url


def text_of(card: str, part: str) -> str | None:
    found = re.search(rf'<p class="qr-card__{part}">(.*?)</p>', card, re.S)
    return found.group(1).strip() if found else None


def printed_cards(monkeypatch, data=None, ctx=None) -> tuple[list[tuple], dict]:
    """The cards of the page the PDF is printed from, as (scan, title, zone, QR image), and the operation's answer."""
    pages = []
    monkeypatch.setattr(qr_cards.pdf, "render_pdf", lambda page, **_: pages.append(page) or b"%PDF-1.7 cards")
    answer = run("online_order.qr_code.pdf", data, ctx)
    [page] = pages
    cards = [
        (text_of(card, "scan"), text_of(card, "title"), text_of(card, "detail"), re.search(r'src="([^"]+)"', card).group(1))
        for card in CARD.findall(page)
    ]
    return cards, answer


def drawn(url: str) -> str:
    return "data:image/png;base64," + base64.b64encode(qr_image(url, "png")).decode("ascii")


def test_every_table_with_a_qr_gets_its_card_in_the_floor_plan_s_order(monkeypatch):
    terrace = make_zone("Terrace")
    ten, two, one = make_table("10", terrace), make_table("2", terrace), make_table("1")
    make_table("5")
    urls = {table.number: regenerate(table) for table in (ten, two, one)}
    cards, answer = printed_cards(monkeypatch)
    assert cards == [
        ("Scan to order", "Table 1", None, drawn(urls["1"])),
        ("Scan to order", "Table 2", "Terrace", drawn(urls["2"])),
        ("Scan to order", "Table 10", "Terrace", drawn(urls["10"])),
    ]
    assert (answer.filename, answer.content_type) == ("Table QR codes.pdf", "application/pdf")
    assert base64.b64decode(answer.content_base64) == b"%PDF-1.7 cards"


def test_only_the_tables_asked_for_come_and_one_without_a_qr_is_left_out(monkeypatch):
    two, three, four = make_table("2"), make_table("3"), make_table("4")
    regenerate(two)
    regenerate(three)
    cards, _ = printed_cards(monkeypatch, {"table_ids": [str(four.id), str(three.id)]})
    assert [title for _, title, _, _ in cards] == ["Table 3"]


def test_the_cards_and_the_file_s_name_are_in_the_language_of_whoever_downloads_it(monkeypatch):
    regenerate(make_table("7", make_zone("Terraza")))
    cards, answer = printed_cards(monkeypatch, ctx=replace(ctx_for(), language="es"))
    assert [card[:3] for card in cards] == [("Escanea para pedir", "Mesa 7", "Terraza")]
    assert answer.filename == "QR de las mesas.pdf"


def test_the_pdf_is_printed_for_real():
    regenerate(make_table("1"))
    content = base64.b64decode(run("online_order.qr_code.pdf").content_base64)
    assert content.startswith(b"%PDF-")


@pytest.mark.parametrize("name", ["online_order.qr_code.pdf", "online_order.qr_code.page"])
@pytest.mark.parametrize("asked", [None, "without_qr"])
def test_without_a_table_with_a_qr_there_is_nothing_to_print(asked, name):
    without = make_table("1")
    data = {"table_ids": [str(without.id)]} if asked else None
    with pytest.raises(OperationError) as refused:
        run(name, data)
    assert (refused.value.code, refused.value.status) == ("online_order.no_qr_codes", 409)


def test_a_server_that_cannot_print_says_so(monkeypatch):
    regenerate(make_table("1"))

    def no_libraries(*_, **__):
        raise OSError("cannot load library 'libpango'")

    monkeypatch.setattr(qr_cards.pdf, "render_pdf", no_libraries)
    with pytest.raises(OperationError) as refused:
        run("online_order.qr_code.pdf")
    assert (refused.value.code, refused.value.status) == ("online_order.pdf_unavailable", 503)


@pytest.mark.parametrize("name", ["online_order.qr_code.pdf", "online_order.qr_code.page"])
def test_an_employee_does_not_get_the_cards(name):
    regenerate(make_table("1"))
    with pytest.raises(PermissionDenied):
        run(name, ctx=ctx_for("hub_employee"))


@pytest.mark.parametrize("name", ["online_order.qr_code.pdf", "online_order.qr_code.page"])
def test_whoever_cannot_see_the_tables_does_not_get_their_cards(name):
    regenerate(make_table("1"))
    with pytest.raises(PermissionDenied):
        run(name, ctx=ctx_for(permissions={"online_order.view_qr_code"}))


def test_a_business_prints_only_its_own_tables(monkeypatch, hub_b):
    regenerate(make_table("1"))
    with use_hub(hub_b):
        in_b = make_table("2")
        regenerate(in_b, ctx_for(scope=B))
        cards, _ = printed_cards(monkeypatch, ctx=ctx_for(scope=B))
    assert [title for _, title, _, _ in cards] == ["Table 2"]
    with pytest.raises(OperationError) as refused:
        run("online_order.qr_code.pdf", {"table_ids": [str(in_b.id)]})
    assert refused.value.code == "online_order.no_qr_codes"


def test_the_assistant_hands_the_person_the_file_and_the_model_hears_only_its_name():
    regenerate(make_table("1"))
    call = {"call_id": "c1", "name": shared.tool_name("online_order.qr_code.pdf"), "arguments": "{}"}
    function = {"name": call["name"], "arguments": call["arguments"]}
    asking = {"role": "assistant", "content": "", "tool_calls": [{"id": "c1", "type": "function", "function": function}]}
    data = {"messages": [{"role": "user", "content": "give me the QR codes of the tables as a PDF"}, asking], "pending": [call]}

    plan = run("base.assistant.turn", data).model_dump(mode="json")

    [ran] = plan["executed"]
    assert (ran["name"], ran["outcome"]) == ("online_order.qr_code.pdf", "ok")
    assert (ran["file"]["filename"], ran["file"]["content_type"]) == ("Table QR codes.pdf", "application/pdf")
    assert base64.b64decode(ran["file"]["content"]).startswith(b"%PDF-")
    assert ran["file"]["content"] not in json.dumps(plan["append"]) + json.dumps(plan["messages"])


def test_the_page_the_screen_frames_is_the_page_the_pdf_is_printed_from(monkeypatch):
    one, two = make_table("1"), make_table("2")
    regenerate(one)
    regenerate(two)
    pages = []
    monkeypatch.setattr(qr_cards.pdf, "render_pdf", lambda page, **_: pages.append(page) or b"%PDF-1.7 cards")
    asked = {"table_ids": [str(two.id)]}
    run("online_order.qr_code.pdf", asked)
    framed = run("online_order.qr_code.page", asked).html
    assert [framed] == pages
    assert [text_of(card, "title") for card in CARD.findall(framed)] == ["Table 2"]


def test_the_page_carries_the_sheet_s_look_in_itself():
    regenerate(make_table("1"))
    page = run("online_order.qr_code.page").html
    [look] = re.findall(r"<style>(.*?)</style>", page, re.S)
    assert "size: A4" in look and "grid-template-columns: repeat(3, 1fr)" in look and "dashed" in look


def test_the_page_is_the_screen_s_own_and_never_an_assistant_tool():
    assert registry["online_order.qr_code.page"].ai is INTERNAL


def test_on_screen_the_sheet_keeps_the_margins_of_its_paper():
    regenerate(make_table("1"))
    [look] = re.findall(r"<style>(.*?)</style>", run("online_order.qr_code.page").html, re.S)
    margin = re.search(r"@page \{ size: A4; margin: (\d+mm); \}", look).group(1)
    assert re.search(rf"@media screen \{{ \.qr-sheet \{{ padding: {margin}; \}} \}}", look)


def test_on_screen_a_lone_card_is_the_whole_sheet_and_on_paper_it_keeps_its_place():
    regenerate(make_table("1"))
    [look] = re.findall(r"<style>(.*?)</style>", run("online_order.qr_code.page").html, re.S)
    screen = re.findall(r"@media screen \{(.*?)\} \}", look, re.S)
    lone = r"\.qr-sheet:has\(> \.qr-card:only-child\) \{ grid-template-columns: 1fr; width: 59mm; padding: 4mm;"
    assert any(re.search(lone, rules) for rules in screen)
    assert not re.search(lone, re.sub(r"@media screen \{.*?\} \}", "", look, flags=re.S))
