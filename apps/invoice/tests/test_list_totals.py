"""The figures over the Invoices list (INVOICE-F16): what its documents add up to, what is still to be collected of them
and the part of it already past its due date, for the same search and filters as the list. The records are sealed in
VeriFactu's testing environment and never sent: nothing here leaves the machine."""

import datetime as dt

import pytest
from live.context import OperationContext
from live.errors import PermissionDenied

from apps.invoice.tests.conftest import A, HUB_DB, ctx_with, deliver, run
from apps.invoice.tests.manual import HUNDRED, RECIPIENT, line, manual
from apps.invoice.tests.refunded import refund
from base.models import Membership
from base.permissions import access_for

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

#: Noon of 1 December 2026 in Madrid, when the invoices are issued, and of the 30th, when the figures are read.
DEC_1 = ("Europe/Madrid", dt.datetime(2026, 12, 1, 11, 0, tzinfo=dt.UTC))
DEC_30 = ("Europe/Madrid", dt.datetime(2026, 12, 30, 11, 0, tzinfo=dt.UTC))
LEMA = {"customer_name": "Carpintería Lema", "customer_tax_id": "B15022510", "customer_address": "Rúa Nova 8"}
NOTHING = {
    "invoiced_amount": 0,
    "invoiced_count": 0,
    "pending_amount": 0,
    "pending_count": 0,
    "overdue_amount": 0,
    "overdue_count": 0,
}


def totals(ctx: OperationContext | None = None, **filters) -> dict:
    return run("invoice.invoice.totals", filters, ctx).model_dump()


def listed(**filters) -> set[str]:
    return {row.number for row in run("invoice.invoice.list", {"limit": 100, **filters}).rows}


def person(make_user, username: str, role: str) -> OperationContext:
    user = make_user(username, role=role)
    return OperationContext(scope=A, actor=user, permissions=access_for(user, A))


def test_the_list_adds_up_its_documents_what_is_left_to_collect_and_what_is_overdue(at):
    at(DEC_1)
    manual(due_date="2026-12-15")  # 12,10 €, overdue on the 30th
    manual(lines=[HUNDRED], due_date="2027-01-15")  # 121,00 €, not due yet
    paid = manual()
    run("invoice.invoice.mark_paid", {"invoice_id": str(paid.id)})
    at(DEC_30)

    assert totals() == {
        "invoiced_amount": 14520,
        "invoiced_count": 3,
        "pending_amount": 13310,
        "pending_count": 2,
        "overdue_amount": 1210,
        "overdue_count": 1,
    }


def test_an_empty_list_adds_up_to_nothing():
    assert totals() == NOTHING


def test_the_search_and_every_filter_of_the_list_narrow_the_figures(at):
    at(DEC_1)
    lema = manual(**LEMA, lines=[HUNDRED], due_date="2026-12-15")
    manual(due_date="2026-12-15")
    at(DEC_30)

    only_lema = {**NOTHING, "invoiced_amount": 12100, "invoiced_count": 1}
    only_lema |= {"pending_amount": 12100, "pending_count": 1, "overdue_amount": 12100, "overdue_count": 1}
    assert totals(search="Lema") == only_lema
    assert totals(search=lema.number) == only_lema
    assert totals(total_amount_from=5000) == only_lema
    assert totals(issue_date_from="2026-12-02") == NOTHING
    assert totals(status="paid") == NOTHING


def test_what_the_customer_withholds_and_a_rectification_take_off_what_is_left(at):
    at(DEC_1)
    manual(lines=[HUNDRED], withholding_rate=15)  # 121 − 15 = 106 € to collect
    rectified = manual(lines=[line(2000)])  # 24,20 €, taken off whole
    run("invoice.invoice.rectify", {"invoice_id": str(rectified.id), "reason": "Returned"})

    assert totals() == {
        **NOTHING,
        "invoiced_amount": 12100,
        "invoiced_count": 3,
        "pending_amount": 10600,
        "pending_count": 1,
    }
    # Searched by its number, the rectified invoice is alone in the list and has nothing left.
    assert totals(search=rectified.number) == {**NOTHING, "invoiced_amount": 2420, "invoiced_count": 1}


def test_the_full_invoice_that_replaces_a_ticket_of_the_same_list_is_not_added_again(at):
    at(DEC_1)
    ticket = run("invoice.invoice.create", {"series_code": "TICKET", "lines": [line(4000)]})
    replacing = run("invoice.invoice.substitute", {"number": ticket.number, **RECIPIENT}).invoice

    assert totals()["invoiced_amount"] == 4840
    assert totals(search=replacing.number)["invoiced_amount"] == 4840


def test_an_employee_adds_up_only_their_own_invoices(at, make_user):
    ana = person(make_user, "ana", Membership.Role.EMPLOYEE)
    at(DEC_1)
    manual(ana)
    manual(lines=[HUNDRED])

    assert totals(ana)["invoiced_amount"] == 1210
    assert totals()["invoiced_amount"] == 13310


def test_who_opens_everyone_s_invoices_without_the_business_s_totals_adds_up_only_theirs(at, make_user):
    ana = person(make_user, "ana", Membership.Role.EMPLOYEE)
    at(DEC_1)
    manual(ana)
    manual(lines=[HUNDRED])
    every_invoice = OperationContext(
        scope=A,
        actor=ana.actor,
        permissions=ana.permissions | {"invoice.view_all_invoices"} - {"base.view_business_totals"},
    )

    assert totals(every_invoice)["invoiced_amount"] == 1210


def test_whoever_cannot_see_invoices_cannot_ask_it():
    with pytest.raises(PermissionDenied):
        totals(ctx_with("customer.view"))


def test_still_to_collect_and_overdue_are_what_the_list_keeps_under_those_statuses(at, product, charge):
    product("Wax", "WAX", 605, "product.generic")
    at(DEC_1)
    late = manual(due_date="2026-12-15")
    later = manual(due_date="2027-01-15")
    rectified = manual(due_date="2026-12-15")
    run("invoice.invoice.rectify", {"invoice_id": str(rectified.id), "reason": "Returned"})
    ticket = run("invoice.invoice.create", {"series_code": "TICKET", "lines": [line(4000)]})
    replacing = run("invoice.invoice.substitute", {"number": ticket.number, **RECIPIENT}).invoice
    sale = charge("totals-refund", [{"product": "WAX"}])
    deliver("sale.sale.completed")
    refund(sale, 605)
    at(DEC_30)

    figures = totals()
    pending, overdue = listed(status="pending"), listed(status="overdue")
    assert pending == {late.number, later.number, replacing.number}
    assert overdue == {late.number}
    assert (figures["pending_count"], figures["overdue_count"]) == (len(pending), len(overdue))

