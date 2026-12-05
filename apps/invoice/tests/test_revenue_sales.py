"""The revenue the till's sales leave (INVOICE-F44, INVOICE-F45), through their own tickets and rectifications. A voided
sale is no document, as Sales counts it, so the count and the average are those of what was kept; a refunded one still
is. A rectification falls where the amount it takes off fell: one of the full invoice that replaced a ticket takes off
the tickets, and no customer, since the ticket counted without one. The records are sealed in VeriFactu's testing
environment and never sent: nothing here leaves the machine."""

import pytest

from apps.invoice.tests.conftest import HUB_DB, deliver, run
from apps.invoice.tests.manual import RECIPIENT, line, manual
from apps.sale.models.sales import Sale

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

#: The figures of the month that say what a sale left.
FIGURES = ("base", "invoice_base", "ticket_base", "documents", "average")


@pytest.fixture
def shelf(product):
    product("Shampoo", "SHA", 1210, "product.generic")
    product("Wax", "WAX", 605, "product.generic")


def figures(answer: dict, *names: str) -> dict:
    return {name: answer[name] for name in names}


def revenue() -> dict:
    return run("invoice.invoice.revenue", {"period": "this_month"}).model_dump(mode="json")


def customers() -> list[dict]:
    return run("invoice.invoice.revenue_breakdown", {"period": "this_month"}).model_dump(mode="json")["customers"]


def sold(charge, key: str, sku: str):
    """A sale charged at the till and its ticket, as the relay hands the charge to Invoicing."""
    sale = charge(key, [{"product": sku}])
    deliver("sale.sale.completed")
    return sale


def void(sale) -> None:
    run("sale.sale.void", {"sale_id": str(sale.id), "reason": "Wrong table"})
    deliver("sale.sale.voided")


def refund_whole(sale) -> None:
    payment = Sale.objects.get(pk=sale.id).payments.get()
    run(
        "sale.sale.refund",
        {"sale_id": str(sale.id), "reason": "Broken", "allocations": [{"payment_id": str(payment.id), "amount": sale.total}]},
    )
    deliver("sale.sale.refunded")


def replace_ticket(sale) -> None:
    ticket = run("invoice.invoice.by_source", {"sale_id": str(sale.id)}).invoice
    run("invoice.invoice.substitute", {"number": ticket.number, **RECIPIENT})


def test_a_voided_sale_is_no_document_so_the_average_is_that_of_the_ones_kept(shelf, charge):
    sold(charge, "rev-kept", "WAX")
    voided = sold(charge, "rev-voided", "SHA")
    void(voided)
    assert figures(revenue(), *FIGURES) == {
        "base": 500,
        "invoice_base": 0,
        "ticket_base": 500,
        "documents": 1,
        "average": 500,
    }


def test_a_refunded_sale_is_still_a_document_as_sales_counts_it(shelf, charge):
    sold(charge, "rev-kept", "WAX")
    refund_whole(sold(charge, "rev-refunded", "SHA"))
    assert figures(revenue(), "base", "documents", "average") == {"base": 500, "documents": 2, "average": 250}


def test_voiding_a_sale_whose_ticket_was_replaced_takes_off_the_tickets_and_no_customer(shelf, charge):
    manual(lines=[line(3000)])
    sale = sold(charge, "rev-replaced", "SHA")
    replace_ticket(sale)
    void(sale)
    assert figures(revenue(), *FIGURES) == {
        "base": 3000,
        "invoice_base": 3000,
        "ticket_base": 0,
        "documents": 1,
        "average": 3000,
    }
    assert customers() == [{"name": RECIPIENT["customer_name"], "base": 3000}]


def test_refunding_a_sale_whose_ticket_was_replaced_takes_off_the_tickets_and_no_customer(shelf, charge):
    manual(lines=[line(3000)])
    sale = sold(charge, "rev-replaced", "SHA")
    replace_ticket(sale)
    refund_whole(sale)
    assert figures(revenue(), *FIGURES) == {
        "base": 3000,
        "invoice_base": 3000,
        "ticket_base": 0,
        "documents": 2,
        "average": 1500,
    }
    assert customers() == [{"name": RECIPIENT["customer_name"], "base": 3000}]
