"""Linking a bank charge by hand with an expense already in Expenses: the expenses it can go with, closest first, and the
pair the person makes, which pays the expense and which the matching never works out again."""

import datetime as dt

import pytest
from live.errors import Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent

from apps.expense.tests.conftest import HUB_DB, as_system, ctx_for, make_charge, make_expense, run

pytestmark = HUB_DB

DAY = dt.date(2026, 10, 15)
GONE = "0190d1a3-0000-7000-8000-000000000000"


def refreshed(row):
    row.refresh_from_db()
    return row


def candidates(charge, search=None, ctx=None) -> list:
    data = {"id": str(charge.pk), **({"search": search} if search else {})}
    return run("expense.charge.candidates", data, ctx).rows


def link(charge, expense, ctx=None):
    return run("expense.charge.link", {"id": str(charge.pk), "expense_id": str(expense.pk)}, ctx)


def test_the_expenses_to_link_are_those_without_a_charge_the_closest_first():
    from apps.expense.models import Expense

    charge = make_charge(date=DAY, amount=1032)
    far = make_expense(total=1032, issue_date=DAY - dt.timedelta(days=30))
    near = make_expense(total=1032, issue_date=DAY - dt.timedelta(days=2))
    dollars = make_expense(total=1085, issue_date=DAY)
    other = make_expense(total=5000, issue_date=DAY)
    undated = make_expense(total=1032)
    make_charge(description="OTRO", amount=1032, expense=make_expense(total=1032, issue_date=DAY))
    make_expense(status=Expense.Status.READING)
    assert [row.id for row in candidates(charge)] == [near.pk, far.pk, undated.pk, dollars.pk, other.pk]


def test_each_expense_to_link_says_who_issued_it_its_number_date_and_total():
    expense = make_expense(total=1085, issue_date=DAY, supplier_name="Cloud Hosting LLC", number="INV-77")
    (row,) = candidates(make_charge(amount=1032))
    assert (row.id, row.supplier_name, row.number, row.issue_date, row.total, row.status) == (
        expense.pk,
        "Cloud Hosting LLC",
        "INV-77",
        DAY,
        1085,
        "to_review",
    )


def test_the_expenses_to_link_are_searched_by_supplier_or_number():
    charge = make_charge(amount=1032)
    hosting = make_expense(total=1085, issue_date=DAY, supplier_name="Cloud Hosting LLC", number="INV-77")
    make_expense(total=1032, issue_date=DAY, supplier_name="Ferretería Sur", number="A-1")
    assert [row.id for row in candidates(charge, "hosting")] == [hosting.pk]
    assert [row.id for row in candidates(charge, "inv-77")] == [hosting.pk]


def test_an_expense_rejected_for_the_charge_is_not_offered_to_it():
    from apps.expense.models import BankChargeRejection

    charge = make_charge(amount=1032)
    rejected = make_expense(total=1032, issue_date=DAY)
    BankChargeRejection.objects.create(charge=charge, expense=rejected)
    assert candidates(charge) == []
    assert [row.id for row in candidates(make_charge(description="OTRO", amount=1032))] == [rejected.pk]


def test_at_most_twenty_expenses_are_offered():
    for _ in range(21):
        make_expense(total=1032, issue_date=DAY)
    assert len(candidates(make_charge(amount=1032))) == 20


def test_linking_a_charge_ties_it_by_hand_with_the_expense_and_pays_it():
    charge = make_charge(date=DAY, amount=1032)
    expense = make_expense(total=1085, issue_date=DAY - dt.timedelta(days=1))
    answer = link(charge, expense)
    charge = refreshed(charge)
    assert (charge.expense_id, charge.matched_by_hand, charge.marked_paid) == (expense.pk, True, True)
    assert refreshed(expense).paid is True
    assert (answer.status, answer.expense.id) == ("matched", expense.pk)
    happened = list(OutboxEvent.objects.values_list("name", "payload"))
    assert ("expense.charge.updated", {"id": str(charge.pk)}) in happened
    assert ("expense.expense.paid", {"id": str(expense.pk)}) in happened


def test_a_linked_charge_shows_the_total_of_its_expense_to_tell_their_difference():
    answer = link(make_charge(amount=1032), make_expense(total=1085, issue_date=DAY))
    assert (answer.amount, answer.expense.total) == (1032, 1085)


def test_a_charge_that_needed_no_invoice_needs_it_once_linked():
    charge = make_charge(amount=1032, no_invoice_needed=True)
    link(charge, make_expense(total=1032, issue_date=DAY))
    assert refreshed(charge).no_invoice_needed is False


def test_a_pair_linked_by_hand_is_never_worked_out_again():
    charge = make_charge(date=DAY, amount=1032)
    chosen = make_expense(total=1085, issue_date=DAY)
    link(charge, chosen)
    make_expense(total=1032, issue_date=DAY)
    run("expense.charge.match", {}, as_system())
    assert refreshed(charge).expense_id == chosen.pk


def test_an_expense_that_goes_with_another_charge_is_not_linked():
    expense = make_expense(total=1032, issue_date=DAY)
    make_charge(description="OTRO", amount=1032, expense=expense)
    charge = make_charge(amount=1032)
    with pytest.raises(Conflict) as refused:
        link(charge, expense)
    assert refused.value.code == "expense.invoice_taken"
    assert refreshed(charge).expense_id is None


def test_not_this_one_undoes_a_link_and_the_payment_it_made():
    charge = make_charge(date=DAY, amount=1032)
    expense = make_expense(total=1085, issue_date=DAY)
    link(charge, expense)
    run("expense.charge.unmatch", {"id": str(charge.pk)})
    charge = refreshed(charge)
    assert (charge.expense_id, charge.matched_by_hand, charge.marked_paid) == (None, False, False)
    assert refreshed(expense).paid is False
    assert candidates(charge) == []


def test_an_expense_paid_already_stays_paid_when_its_link_is_undone():
    charge = make_charge(amount=1032)
    expense = make_expense(total=1085, issue_date=DAY, paid=True)
    link(charge, expense)
    assert refreshed(charge).marked_paid is False
    run("expense.charge.unmatch", {"id": str(charge.pk)})
    assert refreshed(expense).paid is True


def test_a_charge_or_an_expense_that_no_longer_exists_is_said_so():
    expense = make_expense(total=1032, issue_date=DAY)
    with pytest.raises(NotFound):
        run("expense.charge.link", {"id": GONE, "expense_id": str(expense.pk)})
    with pytest.raises(NotFound):
        run("expense.charge.link", {"id": str(make_charge().pk), "expense_id": GONE})
    with pytest.raises(NotFound):
        run("expense.charge.candidates", {"id": GONE})


@pytest.mark.parametrize("role", ["hub_manager", "hub_accountant"])
def test_only_who_manages_the_bank_links_a_charge_or_sees_what_to_link(role):
    charge, expense = make_charge(amount=1032), make_expense(total=1032, issue_date=DAY)
    with pytest.raises(PermissionDenied):
        link(charge, expense, ctx_for(role))
    with pytest.raises(PermissionDenied):
        candidates(charge, ctx=ctx_for(role))
