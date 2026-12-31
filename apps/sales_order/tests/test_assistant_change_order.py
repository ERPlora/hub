"""A sales order asked to be changed in the assistant's chat (SALES_ORDER-F10): its card names the order by its number and
each line by its product with its boxes, and nothing changes before the person's yes. One no longer pending draws no
card, to change it or to cancel it (SALES_ORDER-F11)."""

import pytest
from live.operations import get

from apps.sales_order.tests.conftest import HUB_DB, ctx_for, lines, run, take
from base import assistant
from base.tests.test_assistant_asks import WITH_ROOM, offered_to, place_in
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to
from base.tests.test_services_assistant import call

pytestmark = HUB_DB

UPDATE = "sales_order.order.update"


@pytest.fixture
def rep(thursday):
    return ctx_for("hub_employee", language="es")


def asked_of(rep, **arguments) -> dict:
    return turn_as(rep, call(UPDATE, arguments))


def said(plan: dict) -> dict:
    return {field["name"]: field["value"] for field in plan["confirm"]["fields"]}


def boxes(order) -> list[tuple[str, int]]:
    return [(line.name, line.boxes) for line in run("sales_order.order.get", {"id": str(order.id)}).lines]


def test_the_card_names_the_order_and_what_it_will_carry_and_the_yes_changes_it(shop, rep):
    order = take(shop.plaza, (shop.beer, 10), (shop.cola, 4))
    before = boxes(order)
    wanted = lines((shop.beer, 12), (shop.water, 2, 5))

    plan = asked_of(rep, number=order.number, lines=wanted, delivery_date="2026-12-14", note="Llamar antes")

    assert plan["confirm"]["risk"] == "normal"
    assert said(plan) == {
        "number": order.number,
        "lines": [
            {"product_id": "Cerveza rubia caja 24 × 33 cl", "boxes": 12},
            {"product_id": "Agua mineral caja 24 × 50 cl", "boxes": 2, "discount": "5"},
        ],
        "delivery_date": "14 dic 2026",
        "note": "Llamar antes",
    }
    assert boxes(order) == before

    done = yes_to(plan, turn_of=lambda *calls, decision: turn_as(rep, *calls, decision=decision))

    assert [(ran["name"], ran["outcome"]) for ran in done["executed"]] == [(UPDATE, "ok")]
    assert boxes(order) == [("Cerveza rubia caja 24 × 33 cl", 12), ("Agua mineral caja 24 × 50 cl", 2)]


def test_an_order_that_does_not_exist_draws_no_card(shop, rep):
    no_card_but_the_model_hears(asked_of(rep, number="P-2026-9999", note="Llamar antes"), "not_found")


def test_an_order_no_longer_pending_draws_no_card(shop, rep):
    order = take(shop.plaza, (shop.beer, 10))
    run("sales_order.order.cancel", {"id": str(order.id)})

    no_card_but_the_model_hears(asked_of(rep, number=order.number, note="Llamar antes"), "sales_order.order_not_pending")


def test_cancelling_an_order_no_longer_pending_draws_no_card(shop, rep):
    order = take(shop.plaza, (shop.beer, 10))
    run("sales_order.order.cancel", {"id": str(order.id)})

    plan = turn_as(rep, call("sales_order.order.cancel", {"number": order.number}))

    no_card_but_the_model_hears(plan, "sales_order.order_not_pending")


def test_the_model_is_told_that_the_lines_it_sends_are_all_the_order_keeps():
    told = get(UPDATE).ai_spec().description
    assert "replace all" in told and "sales_order.order.get" in told


def test_every_read_of_its_screens_is_a_tool_the_model_is_told_of():
    for read in ("list", "customers", "usual", "catalog", "prices"):
        op = get(f"sales_order.order.{read}")
        assert op.ai is None and assistant.tools.is_tool(op) and op.ai_spec().description, read


def test_a_page_put_offline_is_no_change_of_the_lines_of_an_order():
    tools = assistant.tools.catalog(ctx_for("hub_owner", language="es"))
    offered = offered_to(tools, "pon la página web fuera de línea")
    assert place_in(offered, "website.site.unpublish") < (place_in(offered, UPDATE) or WITH_ROOM + 1)


@pytest.mark.parametrize(
    ("language", "phrase"),
    [
        ("es", "cambia el pedido P-2026-0142: 12 cajas de cerveza en vez de 10"),
        ("en", "change order P-2026-0142 to 12 boxes of lager"),
    ],
)
def test_changing_an_order_is_offered_in_the_persons_words(language, phrase):
    tools = assistant.tools.catalog(ctx_for("hub_employee", language=language))
    assert UPDATE in offered_to(tools, phrase, language)
