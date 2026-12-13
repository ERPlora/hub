"""What each customer still owes (SALES_ORDER-F01): their invoices issued and not paid, less what they withhold and
what their rectifications took off, and the part of it already past its due date, for the customers asked."""

import datetime as dt
import uuid

import pydantic
import pytest
from live.context import OperationContext
from live.errors import PermissionDenied

from apps.invoice.tests.conftest import HUB_DB, A, run
from apps.invoice.tests.manual import HUNDRED, LINE, manual

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

ZONE = "Europe/Madrid"
ISSUED = (ZONE, dt.datetime(2026, 11, 1, 11, 0, tzinfo=dt.UTC))
LATER = (ZONE, dt.datetime(2026, 11, 30, 11, 0, tzinfo=dt.UTC))


def card(name: str, tax_id: str):
    return run("customer.customer.create", {"name": name, "tax_id": tax_id, "address": "Calle Mayor 1"})


def owed(*cards, ctx=None) -> dict:
    answer = run("invoice.invoice.owed", {"customer_ids": [str(each.id) for each in cards]}, ctx)
    return {row.customer_id: (row.owed, row.overdue, row.overdue_count) for row in answer.rows}


def test_a_customer_owes_their_invoices_not_paid_and_the_overdue_part_apart(at):
    plaza = card("Bar La Plaza", "B46123456")
    puerto = card("Cervecería El Puerto", "B03987654")
    at(ISSUED)
    late = manual(customer_id=str(plaza.id), due_date="2026-11-15")  # 12,10 €
    manual(customer_id=str(plaza.id), lines=[HUNDRED], due_date="2026-12-15")  # 121,00 €
    paid = manual(customer_id=str(plaza.id), due_date="2026-11-15")
    run("invoice.invoice.mark_paid", {"invoice_id": str(paid.id)})
    manual(customer_id=str(puerto.id))
    at(LATER)

    assert owed(plaza, puerto) == {plaza.id: (13310, 1210, 1), puerto.id: (1210, 0, 0)}
    assert late.number


def test_a_customer_who_owes_nothing_is_left_out():
    quiet = card("Bar Nuevo Mercado", "B03999888")
    assert owed(quiet) == {}


def test_what_the_customer_withholds_and_a_rectification_take_off_what_is_owed(at):
    plaza = card("Bar La Plaza", "B46123456")
    at(ISSUED)
    withheld = manual(customer_id=str(plaza.id), lines=[HUNDRED], withholding_rate=15)  # 121 − 15 = 106 €
    rectified = manual(customer_id=str(plaza.id), lines=[{**LINE, "unit_price": 2000}])
    run("invoice.invoice.rectify", {"invoice_id": str(rectified.id), "reason": "Returned"})

    assert owed(plaza) == {plaza.id: (10600, 0, 0)}
    assert withheld.number


def test_whoever_cannot_see_invoices_cannot_ask_it():
    plaza = card("Bar La Plaza", "B46123456")
    with pytest.raises(PermissionDenied):
        owed(plaza, ctx=OperationContext(scope=A, actor="tester", permissions=frozenset({"customer.view"})))


def test_it_is_asked_for_one_to_a_hundred_customers():
    with pytest.raises(pydantic.ValidationError):
        run("invoice.invoice.owed", {"customer_ids": []})
    with pytest.raises(pydantic.ValidationError):
        run("invoice.invoice.owed", {"customer_ids": [str(uuid.uuid7()) for _ in range(101)]})
