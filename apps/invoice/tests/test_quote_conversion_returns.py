"""An invoice of a quote rectified whole gives back what it took (INVOICE-F35): each item of the quote counts again as
left to invoice what that invoice took of it, and the quote is partially invoiced again, or accepted once none of its
invoices is in force. As Odoo and Business Central do with a credit note of an order's invoice."""

from decimal import Decimal

import pytest
from live.live_registry import live_registry

from apps.invoice import events
from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import HUB_DB, run
from apps.invoice.tests.quoted import WORK, stored
from apps.invoice.tests.test_quote_conversion_parts import (
    MATERIALS,
    MATERIALS_ROW,
    WORK_ROW,
    accepted,
    convert,
    first_week,
    taken,
)

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer")]

RECIPIENT = {"customer_tax_id": "B12345674", "customer_address": "Calle Luna 3"}


def rectify(number: str):
    return run("invoice.invoice.rectify", {"number": number, "reason": "Issued by mistake"}).invoice


def proposed(quote) -> list[tuple]:
    """The items the sheet would bring now: what is left of each."""
    rows = run("invoice.quote.convert", {"number": quote.number, **RECIPIENT}).invoices[-1]
    lines = Invoice.objects.get(pk=rows.id).lines.filter(kind="item").order_by("position")
    return [(line.description, line.quantity) for line in lines]


def test_the_only_invoice_of_a_quote_rectified_whole_leaves_it_accepted_with_everything_to_invoice():
    quote = accepted()
    invoice = convert(quote, **first_week()).invoices[0]
    rectify(invoice.number)
    assert (stored(quote).status, taken(quote)) == ("accepted", [0, 0, 0, 0, 0])
    assert proposed(quote) == [("Hours of work", Decimal("20")), ("Materials", Decimal("2.5"))]


def test_one_of_two_invoices_rectified_whole_gives_back_only_what_it_took():
    quote = accepted()
    first = convert(quote, **first_week()).invoices[0]
    out = convert(quote)
    assert out.status == "invoiced"
    rectify(first.number)
    assert (stored(quote).status, taken(quote)) == ("partially_invoiced", [0, 12, 0, 0, Decimal("2.5")])
    assert proposed(quote) == [("Hours of work", Decimal("8"))]
    assert stored(quote).status == "invoiced"


def test_an_invoice_that_took_more_than_an_item_had_gives_all_of_it_back():
    quote = accepted()
    lines = [{**WORK, "quantity": "25", "quote_position": WORK_ROW}, {**MATERIALS, "quote_position": MATERIALS_ROW}]
    invoice = convert(quote, lines=lines).invoices[0]
    rectify(invoice.number)
    assert (stored(quote).status, taken(quote)) == ("accepted", [0, 0, 0, 0, 0])


def test_an_item_invoiced_in_two_rows_of_one_invoice_counts_both_and_gets_both_back():
    quote = accepted()
    convert(quote, **first_week())
    split = [{**WORK, "quantity": "3", "quote_position": WORK_ROW}, {**WORK, "quantity": "4", "quote_position": WORK_ROW}]
    second = convert(quote, lines=split).invoices[1]
    assert taken(quote) == [0, 15, 0, 0, 0]
    rectify(second.number)
    assert (stored(quote).status, taken(quote)) == ("partially_invoiced", [0, 8, 0, 0, 0])


def test_a_quote_stays_partially_invoiced_while_an_invoice_of_it_is_in_force_even_one_of_rows_it_has_not():
    quote = accepted()
    extra = convert(quote, lines=[{**WORK, "description": "Extra visit", "quantity": "1"}]).invoices[0]
    first = convert(quote, **first_week()).invoices[1]
    rectify(first.number)
    assert (stored(quote).status, taken(quote)) == ("partially_invoiced", [0, 0, 0, 0, 0])
    rectify(extra.number)
    assert stored(quote).status == "accepted"


def test_the_full_invoice_that_replaced_a_ticket_of_the_quote_rectified_whole_gives_back_what_the_ticket_took():
    quote = accepted()
    ticket = convert(quote, **first_week(), series_code="TICKET").invoices[0]
    full = run("invoice.invoice.substitute", {"number": ticket.number, "customer_name": "Reformas Lema", **RECIPIENT})
    rectify(full.invoice.number)
    assert (stored(quote).status, taken(quote)) == ("accepted", [0, 0, 0, 0, 0])


def test_the_quote_keeps_every_invoice_it_had_and_the_rectified_one_says_it_is_cancelled():
    quote = accepted()
    invoice = convert(quote, **first_week()).invoices[0]
    rectify(invoice.number)
    assert [link.number for link in run("invoice.quote.get", {"number": quote.number}).invoices] == [invoice.number]
    assert Invoice.objects.get(pk=invoice.id).status == Invoice.Status.CANCELLED


def test_rectifying_an_invoice_that_comes_from_no_quote_changes_no_quote():
    quote = accepted()
    convert(quote, **first_week())
    own = run("invoice.invoice.create", {"customer_name": "Ana", **RECIPIENT, "lines": [WORK]})
    rectify(own.number)
    assert (stored(quote).status, taken(quote)) == ("partially_invoiced", [0, 8, 0, 0, 0])


def test_the_quote_screens_follow_a_rectification():
    affected = {name for name in live_registry.affected([events.INVOICE_RECTIFIED]) if name.startswith("invoice.quote.")}
    assert affected == {"invoice.quote.list", "invoice.quote.get"}
