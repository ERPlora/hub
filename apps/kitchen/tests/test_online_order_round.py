"""A round of an online order in the kitchen (ONLINE_ORDER-F08, KITCHEN-F05, F08, F10): the customer's phone writes in
Sales as nobody of the staff, so its ticket names no waiter; and a ticket whose check is an online order's says so,
«Online order», on the card, in its detail and on paper, in the business's language. A check of the till says nothing of
it."""

import pytest

from apps.kitchen.models.tickets import Ticket
from apps.printing.models import PrintJob
from base.models import Hub

from .conftest import HUB_DB, HUB_DB_COMMITTED, A, add_line, ctx_for, fire, open_check, run

pytestmark = HUB_DB


def nobody():
    """How an online order writes in Sales: as nobody of the staff."""
    return ctx_for(actor="")


def online_round(product, label: str = "Table 2"):
    """A table's check an online order opened, with a dish its customer ordered, fired to the kitchen."""
    order = open_check(label, source="online")
    add_line(order.id, product("Croquettes"), ctx=nobody())
    fire(order.id, ctx=nobody())
    return order


def card():
    (ticket,) = run("kitchen.ticket.board", {}).cooking
    return ticket


def sheets() -> list[dict]:
    return [job.document for job in PrintJob.objects.filter(document_type="kitchen_order").order_by("created_at", "id")]


def test_before_the_relay_saves_it_the_card_names_no_waiter_and_says_it_is_an_online_order(product):
    online_round(product)
    ticket = card()
    assert (ticket.saved, ticket.label, ticket.waiter, ticket.online) == (False, "Table 2", "", True)


@HUB_DB_COMMITTED
@pytest.mark.parametrize(("language", "label"), [("en", "Table 2 · Online order"), ("es", "Table 2 · Pedido online")])
def test_once_saved_the_card_its_detail_and_its_paper_say_online_order_with_no_waiter(
    relay, product, printers, language, label
):
    Hub.objects.filter(slug=A.key).update(language=language)
    online_round(product)

    relay()

    ticket = card()
    detail = run("kitchen.ticket.get", {"ticket_id": str(ticket.id)})
    assert (ticket.saved, ticket.waiter, ticket.online) == (True, "", True)
    assert (detail.waiter, detail.online, Ticket.objects.get(pk=ticket.id).waiter) == ("", True, "")
    assert [(sheet["label"], sheet["waiter"]) for sheet in sheets()] == [(label, "")]


def test_a_round_of_the_till_s_check_says_nothing_of_online_orders(product, printers):
    order = open_check("Table 4")
    add_line(order.id, product("Burger"))
    sent = run("kitchen.ticket.send", {"order_id": str(order.id)}, ctx_for(actor="luis"))
    assert (sent.waiter, sent.online, card().online) == ("luis", False, False)
    assert [(sheet["label"], sheet["waiter"]) for sheet in sheets()] == [("Table 4", "luis")]
