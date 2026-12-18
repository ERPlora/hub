"""The tables' QR cards, the source the common QR piece prints: a card per table with a QR, in the floor plan's order,
each with what scanning does, the address of the table's page, the table and its zone; only the tables asked for, or
every one; in the language of whoever asks for it. The assistant downloads them as the piece's PDF."""

import base64
import json
from dataclasses import replace

import pytest
from live import assistant as shared
from live.errors import OperationError, PermissionDenied
from live.operations import INTERNAL, registry

from base.queries import qr_cards as piece
from base.tenancy.context import use_hub

from .conftest import HUB_DB, B, ctx_for, make_table, make_zone, run

pytestmark = HUB_DB

SOURCE = "online_order.qr_code.cards"


def regenerate(table, ctx=None) -> str:
    return run("online_order.qr_code.regenerate", {"id": str(table.id)}, ctx).url


def cards(data=None, ctx=None) -> list[tuple]:
    answer = run(SOURCE, data, ctx)
    return [(card.scan, card.title, card.detail, card.url) for card in answer.cards]


def test_every_table_with_a_qr_gets_its_card_in_the_floor_plan_s_order():
    terrace = make_zone("Terrace")
    ten, two, one = make_table("10", terrace), make_table("2", terrace), make_table("1")
    make_table("5")
    urls = {table.number: regenerate(table) for table in (ten, two, one)}
    assert run(SOURCE).name == "Table QR codes"
    assert cards() == [
        ("Scan to order", "Table 1", None, urls["1"]),
        ("Scan to order", "Table 2", "Terrace", urls["2"]),
        ("Scan to order", "Table 10", "Terrace", urls["10"]),
    ]


def test_only_the_tables_asked_for_come_and_one_without_a_qr_is_left_out():
    two, three, four = make_table("2"), make_table("3"), make_table("4")
    regenerate(two)
    regenerate(three)
    assert [title for _, title, _, _ in cards({"table_ids": [str(four.id), str(three.id)]})] == ["Table 3"]


def test_the_cards_and_their_name_are_in_the_language_of_whoever_asks():
    url = regenerate(make_table("7", make_zone("Terraza")))
    spanish = replace(ctx_for(), language="es")
    assert run(SOURCE, ctx=spanish).name == "QR de las mesas"
    assert cards(ctx=spanish) == [("Escanea para pedir", "Mesa 7", "Terraza", url)]


@pytest.mark.parametrize("name", [SOURCE, "online_order.qr_code.pdf"])
@pytest.mark.parametrize("asked", [None, "without_qr"])
def test_without_a_table_with_a_qr_there_is_nothing_to_print(asked, name):
    without = make_table("1")
    data = {"table_ids": [str(without.id)]} if asked else None
    with pytest.raises(OperationError) as refused:
        run(name, data)
    assert (refused.value.code, refused.value.status) == ("online_order.no_qr_codes", 409)


@pytest.mark.parametrize("name", [SOURCE, "online_order.qr_code.pdf"])
def test_an_employee_does_not_get_the_cards(name):
    regenerate(make_table("1"))
    with pytest.raises(PermissionDenied):
        run(name, ctx=ctx_for("hub_employee"))


@pytest.mark.parametrize("name", [SOURCE, "online_order.qr_code.pdf"])
def test_whoever_cannot_see_the_tables_does_not_get_their_cards(name):
    regenerate(make_table("1"))
    with pytest.raises(PermissionDenied):
        run(name, ctx=ctx_for(permissions={"online_order.view_qr_code"}))


def test_a_business_prints_only_its_own_tables(hub_b):
    regenerate(make_table("1"))
    with use_hub(hub_b):
        in_b = make_table("2")
        regenerate(in_b, ctx_for(scope=B))
        assert [title for _, title, _, _ in cards(ctx=ctx_for(scope=B))] == ["Table 2"]
    with pytest.raises(OperationError) as refused:
        run(SOURCE, {"table_ids": [str(in_b.id)]})
    assert refused.value.code == "online_order.no_qr_codes"


def test_the_screen_s_window_prints_them_with_the_common_piece():
    one, two = make_table("1"), make_table("2")
    regenerate(one)
    regenerate(two)
    asked = {"source": SOURCE, "params": json.dumps({"table_ids": [str(two.id)]})}
    page = run("base.qr_card.page", asked).html
    assert "<title>Table QR codes</title>" in page
    assert '<p class="qr-card__title">Table 2</p>' in page and "Table 1" not in page


def test_the_assistant_s_pdf_is_the_piece_s_pdf_of_the_same_cards(monkeypatch):
    regenerate(two := make_table("2"))
    pages = []
    monkeypatch.setattr(piece.pdf, "render_pdf", lambda page, **_: pages.append(page) or b"%PDF-1.7 cards")
    answer = run("online_order.qr_code.pdf", {"table_ids": [str(two.id)]})
    asked = {"source": SOURCE, "params": json.dumps({"table_ids": [str(two.id)]})}
    assert pages == [run("base.qr_card.page", asked).html]
    assert (answer.filename, answer.content_type) == ("Table QR codes.pdf", "application/pdf")
    assert base64.b64decode(answer.content_base64) == b"%PDF-1.7 cards"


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


def test_the_cards_are_the_piece_s_source_alone_never_an_assistant_tool_nor_a_route():
    op = registry[SOURCE]
    assert (op.ai, op.expose_api) == (INTERNAL, False)
    assert "online_order.qr_code.page" not in registry
