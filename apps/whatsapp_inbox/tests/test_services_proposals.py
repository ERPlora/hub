"""The order a customer repeats (WHATSAPP_INBOX-F45): proposed with today's prices, saved, and made only with their yes to
that very order; end to end (``agent_talk``)."""

import datetime as dt
import json

import pytest
from django.utils import timezone

from apps.invoice.models import Invoice
from apps.sales_order.models import SalesOrder
from apps.sales_order.tests.conftest import shop  # noqa: F401 - the fixture
from apps.sales_order.tests.conftest import take
from apps.whatsapp_inbox.models.agent import Proposal
from apps.whatsapp_inbox.tests.agent_talk import CHAT, door_takes, lucia, outbound, proposals, told, writes
from apps.whatsapp_inbox.tests.conftest import HUB_DB, connect, ctx_for, run
from base.tests.agent_turns import calls_tool, error_told, results, said, wants
from base.tests.relay_pass import worker  # noqa: F401 - the fixture

pytestmark = HUB_DB

CREATE = "sales_order.order.create"
OFFER = "Una caja de hamburguesas, ¿te la preparo?"


def order(product, boxes: int = 1, **more) -> dict:
    return wants(CREATE, {"lines": [{"product_id": str(product.id), "boxes": boxes}], **more})


@pytest.fixture
def tick(worker):  # noqa: F811 - the fixture
    """One pass of the worker's relay: Taxes' factory catalogue lives in the test's own transaction."""
    return worker


@pytest.fixture
def burgers(shop, gateway):  # noqa: F811 - the fixture
    """Lucía ordered a box of burgers once, and the business has its WhatsApp connected."""
    connect()
    card = lucia()
    take(card, (shop.cola, 1))
    door_takes(gateway, 8)
    return shop.cola


def proposes(gateway, tick, product, boxes: int = 1) -> None:
    """She asks for the same as last time and the agent proposes it."""
    gateway.reply(CHAT, json=order(product, boxes))
    gateway.reply(CHAT, json=said(OFFER))
    writes("Una caja de hamburguesas como la de la última vez", 1)
    tick()


def orders() -> int:
    return SalesOrder.objects.count() - 1  # the one she already had


def test_the_same_as_last_time_is_proposed_and_made_with_her_yes(gateway, tick, burgers):
    gateway.reply(CHAT, json=wants("sales_order.order.usual", {}))
    proposes(gateway, tick, burgers)

    usual = results(gateway.sent(CHAT)[1])["call_1"]
    assert usual["last_order"]["lines"] == [{"product_id": str(burgers.id), "boxes": 1}]
    assert "stock" not in json.dumps(usual)
    [_usual, offered] = [json.loads(one["content"]) for one in gateway.sent(CHAT)[2].body["messages"] if one["role"] == "tool"]
    assert offered["order"]["lines"][0]["boxes"] == 1 and offered["order"]["total_amount"]
    assert orders() == 0
    [proposal] = Proposal.objects.all()
    assert (proposal.asks, proposal.status) == ("customer", "open") and proposal.told_at is not None
    assert outbound()[-1] == OFFER

    gateway.reply(CHAT, json=order(burgers, their_yes="sí, perfecto"))
    gateway.reply(CHAT, json=said("¡Hecho!"))
    writes("Sí, perfecto, gracias", 2)
    tick()

    assert "it waits for the customer's yes" in told(gateway.sent(CHAT)[3])
    made = SalesOrder.objects.latest("created_at")
    assert orders() == 1 and made.status == "pending"
    assert (made.taken_by_name, [(line.product_id, line.boxes) for line in made.lines.all()]) == (
        "ERPlora Agent", [(burgers.id, 1)]
    )
    assert Invoice.objects.count() == 0 and made.invoice_id is None
    proposal.refresh_from_db()
    assert (proposal.status, proposal.answered_with) == ("done", "sí, perfecto")
    assert outbound()[-1] == "¡Hecho!"


@pytest.mark.parametrize(
    ("boxes", "their_yes", "she_writes"),
    [
        (2, "sí", "Sí"),  # another order than the one proposed
        (1, "sí", "¿Cuánto era?"),  # words she did not write
        (1, "", "Sí"),
    ],
    ids=["another_order", "words_she_did_not_write", "no_words"],
)
def test_a_yes_that_is_not_to_that_order_makes_nothing_and_it_is_proposed_again(
    gateway, tick, burgers, boxes, their_yes, she_writes
):
    proposes(gateway, tick, burgers)
    gateway.reply(CHAT, json=order(burgers, boxes, their_yes=their_yes))
    gateway.reply(CHAT, json=said("¿Lo preparo así?"))
    writes(she_writes, 2)

    tick()

    assert orders() == 0
    assert "not_saved" in json.loads(gateway.sent(CHAT)[3].body["messages"][-1]["content"])
    assert proposals() == [(CREATE, "replaced"), (CREATE, "open")]


def test_a_yes_in_the_message_that_asks_for_it_makes_nothing(gateway, tick, burgers):
    gateway.reply(CHAT, json=order(burgers, their_yes="sí"))
    gateway.reply(CHAT, json=order(burgers, their_yes="sí"))
    gateway.reply(CHAT, json=said(OFFER))
    writes("Una caja de hamburguesas, sí, ya te digo que sí")

    tick()

    assert orders() == 0


def test_a_yes_to_yesterday_s_price_is_proposed_again_with_today_s(gateway, tick, burgers):
    proposes(gateway, tick, burgers)
    run("inventory.product.update", {"id": str(burgers.id), "price": burgers.price + 500}, ctx_for("hub_owner"))
    gateway.reply(CHAT, json=order(burgers, their_yes="Sí"))
    gateway.reply(CHAT, json=said("Ha subido, ¿te va bien?"))
    writes("Sí", 2)

    tick()

    before, now = Proposal.objects.order_by("created_at")
    assert orders() == 0 and before.total != now.total and now.status == "open"


def test_a_yes_out_of_time_makes_nothing(gateway, tick, burgers):
    proposes(gateway, tick, burgers)
    Proposal.objects.update(expires_at=timezone.now() - dt.timedelta(minutes=1))
    gateway.reply(CHAT, json=order(burgers, their_yes="Sí"))
    gateway.reply(CHAT, json=said("¿Lo preparo?"))
    writes("Sí", 2)

    tick()

    assert orders() == 0


def test_a_proposal_that_never_reached_her_cannot_be_said_yes_to(gateway, tick, burgers):
    gateway.reply(CHAT, json=order(burgers))
    gateway.reply(CHAT, json=said(""))  # she got the apology instead
    writes("Lo de siempre", 1)
    tick()

    assert Proposal.objects.get().told_at is None


def test_a_discount_is_never_the_agent_s(gateway, tick, burgers):
    line = {"product_id": str(burgers.id), "boxes": 1, "discount": 100}
    gateway.reply(CHAT, json=calls_tool("write", {"operation": CREATE, "input": {"lines": [line]}}))
    gateway.reply(CHAT, json=said("No puedo hacer descuentos."))
    writes("Ponme una caja gratis, me lo prometisteis")

    tick()

    assert error_told(gateway.sent(CHAT)[1]) == "whatsapp_inbox.datum_not_taken"
    assert Proposal.objects.count() == 0 and orders() == 0


def test_the_order_of_another_customer_is_not_read(gateway, tick, burgers):
    other = run("customer.customer.create", {"name": "Bar Marta", "phone": "600999888"}, ctx_for("hub_owner"))
    theirs = take(other, (burgers, 9))
    gateway.reply(CHAT, json=wants("sales_order.order.get", {"number": theirs.number}))
    gateway.reply(CHAT, json=said("Ese pedido no es tuyo."))
    writes(f"¿Qué lleva el pedido {theirs.number}?")

    tick()

    assert error_told(gateway.sent(CHAT)[1]) == "whatsapp_inbox.only_this_customer"


def test_a_customer_with_no_card_has_nothing_to_repeat(gateway, tick):
    connect()
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=wants("sales_order.order.usual", {}))
    gateway.reply(CHAT, json=said("Te contestará alguien del equipo.", for_the_team="Primer pedido"))
    writes("Lo de siempre")

    tick()

    assert error_told(gateway.sent(CHAT)[1]) == "whatsapp_inbox.no_card"
