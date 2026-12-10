"""What a person does with a bank charge: uploads its invoice, says it needs none (and undoes it) or lets go of an
expense that is not its own, which is then never offered to it again."""

import base64
import datetime as dt

import pytest
from live.errors import Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent

from apps.expense.tests.conftest import HUB_DB, PDF, PNG, ctx_for, make_charge, make_expense, run

pytestmark = HUB_DB

DAY = dt.date(2026, 10, 15)
GONE = "0190d1a3-0000-7000-8000-000000000000"


def refreshed(charge):
    charge.refresh_from_db()
    return charge


def events() -> list[tuple[str, dict]]:
    return list(OutboxEvent.objects.order_by("id").values_list("name", "payload"))


def upload_invoice(charge, content: bytes = PDF, name: str = "bill.pdf", ctx=None):
    data = {"id": str(charge.pk), "name": name, "content_base64": base64.b64encode(content).decode()}
    return run("expense.charge.upload_invoice", data, ctx)


def test_marking_that_a_charge_needs_no_invoice():
    charge = make_charge()
    answer = run("expense.charge.mark_not_needed", {"id": str(charge.pk)})
    assert refreshed(charge).no_invoice_needed is True
    assert (answer.id, answer.status) == (charge.pk, "not_needed")
    assert events() == [("expense.charge.updated", {"id": str(charge.pk)})]


def test_a_charge_that_needs_no_invoice_lets_go_of_its_expense():
    charge = make_charge(expense=make_expense(total=12100))
    run("expense.charge.mark_not_needed", {"id": str(charge.pk)})
    assert refreshed(charge).expense_id is None


def test_asking_again_for_its_invoice_looks_for_an_expense():
    expense = make_expense(total=12100, issue_date=DAY)
    charge = make_charge(date=DAY, amount=12100, no_invoice_needed=True)
    answer = run("expense.charge.mark_needed", {"id": str(charge.pk)})
    charge = refreshed(charge)
    assert (charge.no_invoice_needed, charge.expense_id) == (False, expense.pk)
    assert answer.status == "matched"


def test_letting_go_of_an_expense_never_offers_it_again_and_looks_for_another():
    from apps.expense.models import BankChargeRejection

    wrong = make_expense(total=12100, issue_date=DAY)
    right = make_expense(total=12100, issue_date=DAY - dt.timedelta(days=10))
    charge = make_charge(date=DAY, amount=12100, expense=wrong)
    answer = run("expense.charge.unmatch", {"id": str(charge.pk)})
    assert refreshed(charge).expense_id == right.pk
    assert answer.expense.id == right.pk
    assert BankChargeRejection.objects.filter(charge=charge, expense=wrong).exists()


def test_letting_go_of_the_only_expense_leaves_the_charge_without_invoice():
    charge = make_charge(date=DAY, amount=12100, expense=make_expense(total=12100, issue_date=DAY))
    answer = run("expense.charge.unmatch", {"id": str(charge.pk)})
    assert (refreshed(charge).expense_id, answer.status) == (None, "missing")
    assert events()[0] == ("expense.charge.updated", {"id": str(charge.pk)})


@pytest.mark.usefixtures("hub_files")
def test_uploading_the_invoice_of_a_charge_makes_its_expense_and_ties_them():
    from apps.expense.models import Expense

    charge = make_charge(no_invoice_needed=True)
    answer = upload_invoice(charge)
    expense = Expense.objects.get()
    assert (expense.status, expense.file_name) == ("reading", "bill.pdf")
    charge = refreshed(charge)
    assert (charge.expense_id, charge.no_invoice_needed) == (expense.pk, False)
    assert (answer.existing, answer.charge.status, answer.charge.expense.id) == (False, "matched", expense.pk)
    assert [name for name, _ in events()] == ["expense.expense.uploaded", "expense.expense.paid", "expense.charge.updated"]


@pytest.mark.usefixtures("hub_files")
def test_an_invoice_uploaded_already_is_tied_as_it_is():
    from apps.expense.models import Expense

    first = make_charge()
    upload_invoice(first)
    run("expense.charge.unmatch", {"id": str(first.pk)})
    second = make_charge(description="OTRO")
    answer = upload_invoice(second, name="same bill.pdf")
    assert answer.existing is True
    assert Expense.objects.count() == 1
    assert refreshed(second).expense_id == Expense.objects.get().pk


@pytest.mark.usefixtures("hub_files")
def test_an_invoice_already_with_another_charge_is_not_tied_twice():
    first, second = make_charge(), make_charge(description="OTRO")
    upload_invoice(first, PNG, "bill.png")
    with pytest.raises(Conflict) as refused:
        upload_invoice(second, PNG, "bill.png")
    assert refused.value.code == "expense.invoice_taken"
    assert refreshed(second).expense_id is None


@pytest.mark.parametrize(
    ("name", "data"),
    [
        ("expense.charge.mark_not_needed", {}),
        ("expense.charge.mark_needed", {}),
        ("expense.charge.unmatch", {}),
        ("expense.charge.upload_invoice", {"name": "bill.pdf", "content_base64": "eA=="}),
    ],
)
def test_a_charge_that_no_longer_exists_is_said_so(name, data):
    with pytest.raises(NotFound):
        run(name, {"id": GONE, **data})


@pytest.mark.parametrize("role", ["hub_manager", "hub_accountant"])
@pytest.mark.parametrize("name", ["expense.charge.mark_not_needed", "expense.charge.mark_needed", "expense.charge.unmatch"])
def test_only_who_manages_the_bank_acts_on_a_charge(role, name):
    charge = make_charge()
    with pytest.raises(PermissionDenied):
        run(name, {"id": str(charge.pk)}, ctx_for(role))


def test_letting_go_of_an_expense_the_matching_paid_leaves_it_pending_again():
    from apps.expense.models import Expense

    expense = make_expense(total=12100, issue_date=DAY, paid=True)
    charge = make_charge(date=DAY, amount=12100, expense=expense, marked_paid=True)
    run("expense.charge.unmatch", {"id": str(charge.pk)})
    assert Expense.objects.get(pk=expense.pk).paid is False
    assert ("expense.expense.updated", {"id": str(expense.pk)}) in events()
    assert refreshed(charge).marked_paid is False


def test_letting_go_of_an_expense_paid_by_hand_keeps_it_paid():
    from apps.expense.models import Expense

    expense = make_expense(total=12100, issue_date=DAY, paid=True)
    charge = make_charge(date=DAY, amount=12100, expense=expense, marked_paid=False)
    run("expense.charge.unmatch", {"id": str(charge.pk)})
    assert Expense.objects.get(pk=expense.pk).paid is True


def test_a_charge_that_needs_no_invoice_takes_back_the_payment_its_matching_made():
    from apps.expense.models import Expense

    expense = make_expense(total=12100, issue_date=DAY, paid=True)
    charge = make_charge(date=DAY, amount=12100, expense=expense, marked_paid=True)
    run("expense.charge.mark_not_needed", {"id": str(charge.pk)})
    assert Expense.objects.get(pk=expense.pk).paid is False


@pytest.mark.usefixtures("hub_files")
def test_the_invoice_uploaded_for_a_charge_is_paid():
    from apps.expense.models import Expense

    charge = make_charge()
    upload_invoice(charge)
    assert (Expense.objects.get().paid, refreshed(charge).marked_paid) == (True, True)


@pytest.mark.usefixtures("hub_files")
def test_the_invoice_uploaded_for_a_charge_fixes_the_pair():
    charge = make_charge()
    upload_invoice(charge)
    assert refreshed(charge).matched_by_hand is True
    run("expense.charge.unmatch", {"id": str(charge.pk)})
    assert refreshed(charge).matched_by_hand is False
