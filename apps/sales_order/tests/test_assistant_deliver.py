"""Delivering and invoicing an order asked in the assistant's chat (SALES_ORDER-F06): a new one, said by its customer and
its lines, draws its card as one on the New order screen is delivered; a pending one is found by its number before its
card, and one that does not exist draws none. Nothing is saved or invoiced before the person's yes."""

import pytest

from apps.sales_order.models import SalesOrder
from apps.sales_order.tests.conftest import HUB_DB, ctx_for, lines, take
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to
from base.tests.test_services_assistant import call

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves", "thursday")]

DELIVER = "sales_order.order.deliver"


@pytest.fixture
def rep():
    return ctx_for("hub_employee")


def asked_of(rep, **arguments) -> dict:
    return turn_as(rep, call(DELIVER, arguments))


def said(plan: dict) -> dict:
    return {field["name"]: field["value"] for field in plan["confirm"]["fields"]}


def said_yes(rep, plan: dict) -> dict:
    return yes_to(plan, turn_of=lambda *calls, decision: turn_as(rep, *calls, decision=decision))


def test_a_new_order_draws_its_card_and_the_yes_saves_and_invoices_it(shop, rep):
    plan = asked_of(rep, customer_id=str(shop.plaza.id), lines=lines((shop.beer, 2)), payment="cash")

    assert (plan["confirm"]["operation"], plan["confirm"]["risk"]) == (DELIVER, "high")
    assert not SalesOrder.objects.exists()

    done = said_yes(rep, plan)

    assert [(ran["name"], ran["outcome"]) for ran in done["executed"]] == [(DELIVER, "ok")]
    order = SalesOrder.objects.get()
    assert (order.customer_id, order.status, order.payment) == (shop.plaza.id, "invoiced", "cash")
    assert order.invoice_number


def test_a_pending_order_by_its_number_draws_its_card(shop, rep):
    order = take(shop.plaza, (shop.beer, 10))

    plan = asked_of(rep, number=order.number.lower(), payment="credit", days=30)

    assert plan["confirm"]["operation"] == DELIVER
    assert said(plan)["number"] == order.number
    assert SalesOrder.objects.get().status == "pending"


def test_an_order_that_does_not_exist_draws_no_card(shop, rep):
    no_card_but_the_model_hears(asked_of(rep, number="P-2026-9999", payment="cash"), "not_found")
