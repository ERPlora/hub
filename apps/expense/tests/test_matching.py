"""Matching the charges without an invoice with the expenses: the same amount, the expense issued between 90 days before
and 20 days after the charge, one charge per expense; the supplier's name in the description, then the nearest date,
break a tie. It runs as the system when an expense is read, changed, confirmed or discarded."""

import base64
import datetime as dt
import json

import pytest
from live.models import OutboxEvent

from apps.expense.tests.conftest import CHAT, HUB_DB, QUOTA, PDF, as_system, make_charge, make_expense, run

pytestmark = HUB_DB

DAY = dt.date(2026, 10, 15)


def match() -> int:
    return run("expense.charge.match", {}, as_system()).count


def expense_of(charge):
    charge.refresh_from_db()
    return charge.expense_id


@pytest.mark.parametrize(
    ("issued", "matched"),
    [
        (DAY - dt.timedelta(days=90), True),
        (DAY - dt.timedelta(days=91), False),
        (DAY + dt.timedelta(days=20), True),
        (DAY + dt.timedelta(days=21), False),
        (DAY, True),
    ],
)
def test_an_expense_of_the_same_amount_issued_near_the_charge_matches(issued, matched):
    expense = make_expense(total=12100, issue_date=issued)
    charge = make_charge(date=DAY, amount=12100)
    assert match() == int(matched)
    assert expense_of(charge) == (expense.pk if matched else None)


def test_another_amount_never_matches():
    make_expense(total=12101, issue_date=DAY)
    charge = make_charge(date=DAY, amount=12100)
    assert match() == 0
    assert expense_of(charge) is None


def test_an_expense_goes_with_one_charge_and_the_oldest_charge_takes_it():
    expense = make_expense(total=12100, issue_date=DAY)
    later = make_charge(date=DAY + dt.timedelta(days=2), amount=12100)
    earlier = make_charge(date=DAY, amount=12100)
    match()
    assert (expense_of(earlier), expense_of(later)) == (expense.pk, None)


def test_the_supplier_named_in_the_description_wins_a_tie():
    make_expense(total=12100, issue_date=DAY, supplier_name="Makro")
    named = make_expense(total=12100, issue_date=DAY - dt.timedelta(days=30), supplier_name="Iberdrola Clientes, S.A.U.")
    charge = make_charge(date=DAY, amount=12100, description="RECIBO IBERDROLA CLIENTES SAU")
    match()
    assert expense_of(charge) == named.pk


def test_without_a_name_the_nearest_date_wins_a_tie():
    make_expense(total=12100, issue_date=DAY - dt.timedelta(days=40))
    near = make_expense(total=12100, issue_date=DAY - dt.timedelta(days=3))
    charge = make_charge(date=DAY, amount=12100, description="TRANSFERENCIA")
    match()
    assert expense_of(charge) == near.pk


def test_an_expense_being_read_never_matches_and_one_to_review_or_confirmed_does():
    from apps.expense.models import Expense

    make_expense(total=100, issue_date=DAY, status=Expense.Status.READING)
    review = make_expense(total=200, issue_date=DAY)
    confirmed = make_expense(total=300, issue_date=DAY, status=Expense.Status.CONFIRMED)
    reading, to_review, done = (make_charge(date=DAY, amount=amount) for amount in (100, 200, 300))
    match()
    assert (expense_of(reading), expense_of(to_review), expense_of(done)) == (None, review.pk, confirmed.pk)


def test_an_expense_already_with_a_charge_is_never_taken_again():
    expense = make_expense(total=12100, issue_date=DAY)
    make_charge(date=DAY, amount=12100, expense=expense)
    other = make_charge(date=DAY, amount=12100)
    assert match() == 0
    assert expense_of(other) is None


def test_a_rejected_expense_is_never_offered_to_that_charge_again():
    from apps.expense.models import BankChargeRejection

    expense = make_expense(total=12100, issue_date=DAY)
    charge = make_charge(date=DAY, amount=12100)
    BankChargeRejection.objects.create(charge=charge, expense=expense)
    assert match() == 0


def test_a_charge_that_needs_no_invoice_is_never_matched():
    make_expense(total=12100, issue_date=DAY)
    charge = make_charge(date=DAY, amount=12100, no_invoice_needed=True)
    assert match() == 0
    assert expense_of(charge) is None


def test_each_charge_matched_is_announced_with_its_expense_paid():
    expense = make_expense(total=12100, issue_date=DAY)
    charge = make_charge(date=DAY, amount=12100)
    match()
    assert list(OutboxEvent.objects.order_by("id").values_list("name", "payload")) == [
        ("expense.expense.paid", {"id": str(expense.pk)}),
        ("expense.charge.updated", {"id": str(charge.pk)}),
    ]


def test_the_system_alone_runs_the_matching():
    from live.errors import PermissionDenied

    from apps.expense.tests.conftest import ctx_for

    with pytest.raises(PermissionDenied):
        run("expense.charge.match", {}, ctx_for("hub_owner"))


@pytest.mark.usefixtures("hub_files", "no_pauses")
def test_an_expense_read_matches_its_charge(gateway, worker):
    read = {"kind": "invoice", "supplier_name": "Iberdrola", "issue_date": "2026-10-10", "total": 121}
    call = {"type": "function_call", "call_id": "c1", "name": "record_expense", "arguments": json.dumps(read)}
    gateway.reply(CHAT, json={"output": [call], "continuation": "t", "quota": QUOTA})
    charge = make_charge(date=DAY, amount=12100)
    data = {"name": "march.pdf", "content_base64": base64.b64encode(PDF).decode()}
    expense = worker.request("expense.expense.upload", data).expense
    worker()
    worker()
    assert expense_of(charge) == expense.id


def test_a_discarded_expense_releases_its_charge_for_another_one(worker):
    expense = make_expense(total=12100, issue_date=DAY)
    other = make_expense(total=12100, issue_date=DAY - dt.timedelta(days=5))
    charge = make_charge(date=DAY, amount=12100, expense=expense)
    worker.request("expense.expense.discard", {"id": str(expense.pk)})
    worker()
    assert expense_of(charge) == other.pk


def test_matching_an_unpaid_expense_marks_it_paid_and_says_so():
    from apps.expense.models import Expense

    expense = make_expense(total=12100, issue_date=DAY, paid=False)
    charge = make_charge(date=DAY, amount=12100)
    match()
    charge.refresh_from_db()
    assert (Expense.objects.get(pk=expense.pk).paid, charge.marked_paid) == (True, True)
    assert ("expense.expense.paid", {"id": str(expense.pk)}) in list(OutboxEvent.objects.values_list("name", "payload"))


def test_matching_an_expense_paid_by_hand_leaves_it_as_it_was():
    expense = make_expense(total=12100, issue_date=DAY, paid=True)
    charge = make_charge(date=DAY, amount=12100)
    match()
    charge.refresh_from_db()
    assert (charge.expense_id, charge.marked_paid) == (expense.pk, False)
    assert not OutboxEvent.objects.filter(name="expense.expense.paid").exists()


def test_an_expense_paid_by_its_charge_no_longer_counts_as_due_nor_payable(at):
    import datetime as dt_

    from apps.expense.models import Settings

    at(("Europe/Madrid", dt_.datetime(2026, 10, 20, 11, 0, tzinfo=dt_.UTC)))
    Settings.objects.create(remind_enabled=True, remind_days=3)
    make_expense(status="confirmed", total=12100, issue_date=DAY, paid=False, due_date=dt_.date(2026, 10, 18))
    assert run("expense.expense.count_due", {}).count == 1
    make_charge(date=DAY, amount=12100)
    match()
    assert run("expense.expense.count_due", {}).count == 0
    assert run("expense.balance.summary", {"period": "2026-10"}).payable_count == 0


def test_the_supplier_named_in_the_details_wins_a_tie():
    make_expense(total=12100, issue_date=DAY, supplier_name="Makro")
    named = make_expense(total=12100, issue_date=DAY - dt.timedelta(days=30), supplier_name="Iberdrola Clientes, S.A.U.")
    charge = make_charge(date=DAY, amount=12100, description="ADEUDO A SU CARGO", details="IBERDROLA CLIENTES SAU")
    match()
    assert expense_of(charge) == named.pk
