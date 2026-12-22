"""How a sale's line of the drawer names its document (CASH_REGISTER-F11, F13 to F15 and F17): by the number Invoicing
gave the ticket or the invoice of the sale, the one its paper prints, and by nothing while it has none. Against the real
Sales and Invoicing apps."""

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.operations import current_alias

from apps.cash_register.tests.conftest import HUB_DB, charge, drawer_lock_off, open_session, refund, run, void
from apps.invoice.tests.conftest import ISSUER
from apps.sale.models.sales import Sale

pytestmark = HUB_DB


def movements(**query):
    return run("cash_register.movement.list", {"dir": "asc", **query}).rows


def issued_number(sale) -> str:
    number = Sale.objects.get(pk=sale.id).invoice_number
    assert number and number != sale.number
    return number


@pytest.fixture
def issuer(db):
    return run("invoice.issuer.update", ISSUER)


def test_a_sale_its_refund_and_its_void_carry_the_number_of_the_sale_s_document(issuer, coffee):
    session = open_session(10000)
    refunded, voided = charge("2"), charge("1")
    refund(refunded, 150)
    void(voided)
    kept, gone = issued_number(refunded), issued_number(voided)
    assert [(row.type, row.document_number, row.sale_number) for row in movements(session_id=str(session.id))] == [
        ("sale", kept, refunded.number),
        ("sale", gone, voided.number),
        ("refund", kept, refunded.number),
        ("void", gone, voided.number),
    ]


def test_a_closed_shift_and_the_sales_in_no_shift_carry_it_too(issuer, coffee):
    session = open_session(10000)
    inside = charge("1")
    run("cash_register.session.close", {"closing_balance": 10150})
    assert [row.document_number for row in movements(session_id=str(session.id))] == [issued_number(inside)]
    with drawer_lock_off():
        outside = charge("1")
    assert [row.document_number for row in movements(unassigned=True)] == [issued_number(outside)]


def test_a_sale_without_a_document_has_no_document_number_until_it_is_issued(coffee):
    session = open_session(10000)
    sale = charge("1")
    query = {"session_id": str(session.id)}
    run("cash_register.movement.add", {"type": "in", "amount": 500, "description": "Change"})
    run("cash_register.session.close", {"closing_balance": 10650})
    assert [(row.type, row.document_number) for row in movements(**query)] == [("sale", ""), ("in", "")]
    run("invoice.issuer.update", ISSUER)
    run("sale.sale.issue_documents", {"sale_id": str(sale.id)})
    assert [(row.type, row.document_number) for row in movements(**query)] == [("sale", issued_number(sale)), ("in", "")]


def test_a_line_is_found_by_the_number_of_its_document_and_by_that_of_its_sale(issuer, coffee):
    session = open_session(10000)
    charge("1")
    second = charge("1")
    for text in (issued_number(second).lower(), second.number):
        assert [row.sale_id for row in movements(session_id=str(session.id), search=text)] == [second.id]


def test_more_sales_in_the_shift_ask_the_database_nothing_more(issuer, coffee):
    session = open_session(10000)

    def reads() -> int:
        with CaptureQueriesContext(connections[current_alias()]) as asked:
            movements(session_id=str(session.id))
        return len(asked)

    charge("1")
    one = reads()
    charge("1")
    charge("1")
    assert reads() == one
