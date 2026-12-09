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
SUBSCRIPTION = 18000
SUBSCRIPTION_DAYS = [dt.date(2026, 10, 8), dt.date(2026, 10, 14), dt.date(2026, 10, 27), dt.date(2026, 11, 6)]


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


def test_an_expense_fitting_two_charges_goes_with_the_one_of_its_day():
    expense = make_expense(total=12100, issue_date=DAY)
    later = make_charge(date=DAY + dt.timedelta(days=2), amount=12100)
    earlier = make_charge(date=DAY, amount=12100)
    match()
    assert (expense_of(earlier), expense_of(later)) == (expense.pk, None)


def test_among_expenses_of_the_same_amount_the_one_of_the_same_day_wins_before_the_name():
    near = make_expense(total=12100, issue_date=DAY, supplier_name="Makro")
    make_expense(total=12100, issue_date=DAY - dt.timedelta(days=30), supplier_name="Iberdrola Clientes, S.A.U.")
    charge = make_charge(date=DAY, amount=12100, description="RECIBO IBERDROLA CLIENTES SAU")
    match()
    assert expense_of(charge) == near.pk


def test_among_several_the_supplier_named_in_the_description_decides():
    make_expense(total=12100, issue_date=DAY - dt.timedelta(days=3), supplier_name="Makro")
    named = make_expense(total=12100, issue_date=DAY - dt.timedelta(days=3), supplier_name="Iberdrola Clientes, S.A.U.")
    charge = make_charge(date=DAY, amount=12100, description="RECIBO IBERDROLA CLIENTES SAU")
    match()
    assert expense_of(charge) == named.pk


def test_without_the_same_day_nor_a_name_nothing_is_guessed():
    first = make_expense(total=12100, issue_date=DAY - dt.timedelta(days=40))
    second = make_expense(total=12100, issue_date=DAY - dt.timedelta(days=3))
    charge = make_charge(date=DAY, amount=12100, description="TRANSFERENCIA")
    assert match() == 0
    assert expense_of(charge) is None
    assert not (hasattr(first, "bank_charge") or hasattr(second, "bank_charge"))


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
    named = make_expense(total=12100, issue_date=DAY, supplier_name="Iberdrola Clientes, S.A.U.")
    charge = make_charge(date=DAY, amount=12100, description="ADEUDO A SU CARGO", details="IBERDROLA CLIENTES SAU")
    match()
    assert expense_of(charge) == named.pk


def test_two_charges_and_two_invoices_of_one_amount_on_other_days_are_left_for_the_person():
    for day in (DAY - dt.timedelta(days=9), DAY - dt.timedelta(days=2)):
        make_expense(total=SUBSCRIPTION, issue_date=day, supplier_name="Anthropic")
    made = [make_charge(date=day, amount=SUBSCRIPTION, description="CLAUDE SUB") for day in (DAY - dt.timedelta(days=5), DAY)]
    assert match() == 0
    assert [expense_of(charge) for charge in made] == [None, None]



@pytest.mark.parametrize("order", [[0, 1, 2, 3], [3, 1, 0, 2], [2, 0, 3, 1]])
def test_a_subscription_charged_several_times_pairs_each_charge_with_the_invoice_of_its_day(order):
    invoices = {SUBSCRIPTION_DAYS[i]: make_expense(total=SUBSCRIPTION, issue_date=SUBSCRIPTION_DAYS[i]) for i in order}
    made = {SUBSCRIPTION_DAYS[i]: make_charge(date=SUBSCRIPTION_DAYS[i], amount=SUBSCRIPTION, description="CLAUDE SUB") for i in reversed(order)}
    match()
    assert {day: expense_of(charge) for day, charge in made.items()} == {day: invoice.pk for day, invoice in invoices.items()}


def test_recalculating_untangles_pairs_crossed_before_and_keeps_them_paid():
    from apps.expense.models import Expense

    first, second = (make_expense(total=SUBSCRIPTION, issue_date=day, paid=True) for day in SUBSCRIPTION_DAYS[:2])
    crossed_one = make_charge(date=SUBSCRIPTION_DAYS[0], amount=SUBSCRIPTION, expense=second, marked_paid=True)
    crossed_two = make_charge(date=SUBSCRIPTION_DAYS[1], amount=SUBSCRIPTION, expense=first, marked_paid=True)
    match()
    assert (expense_of(crossed_one), expense_of(crossed_two)) == (first.pk, second.pk)
    assert set(Expense.objects.values_list("paid", flat=True)) == {True}


def test_the_invoice_of_the_charge_s_day_takes_it_and_the_one_left_goes_back_to_pending():
    from apps.expense.models import Expense

    far = make_expense(total=SUBSCRIPTION, issue_date=DAY - dt.timedelta(days=20), paid=True)
    charge = make_charge(date=DAY, amount=SUBSCRIPTION, expense=far, marked_paid=True)
    near = make_expense(total=SUBSCRIPTION, issue_date=DAY)
    match()
    assert expense_of(charge) == near.pk
    assert (Expense.objects.get(pk=near.pk).paid, Expense.objects.get(pk=far.pk).paid) == (True, False)


def test_a_pair_a_person_made_is_never_recalculated():
    far = make_expense(total=SUBSCRIPTION, issue_date=DAY - dt.timedelta(days=20))
    charge = make_charge(date=DAY, amount=SUBSCRIPTION, expense=far, matched_by_hand=True)
    make_expense(total=SUBSCRIPTION, issue_date=DAY)
    match()
    assert expense_of(charge) == far.pk
