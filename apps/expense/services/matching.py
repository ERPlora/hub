"""Matching the bank charges with the expenses uploaded, as QuickBooks suggests a match: the same amount, the expense
issued between 90 days before and 20 days after the charge, one charge per expense. It never guesses: among several
that fit, only the one of the same day, or the one whose supplier the charge names, is taken; otherwise both are left
for the person. An expense a person rejected for a charge is never offered to it again. The pairs matching made are
worked out again each time; a pair a person made stays.
"""

import datetime as dt
import re
import unicodedata

from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.outbox import record_event

from apps.expense import events
from apps.expense.models import BankCharge, BankChargeRejection, Expense
from apps.expense.queries.expenses import SYSTEM
from apps.expense.schemas import CountOut
from apps.expense.schemas.bank import MatchIn

BEFORE = dt.timedelta(days=90)
AFTER = dt.timedelta(days=20)
#: The expenses a charge can go with: those read already, under review or confirmed.
MATCHABLE = (Expense.Status.TO_REVIEW, Expense.Status.CONFIRMED)
_NOT_A_LETTER = re.compile(r"[^A-Z0-9]+")


@operation(
    "expense.charge.match",
    kind="command",
    permission=SYSTEM,
    input=MatchIn,
    output=CountOut,
    ai=INTERNAL,
)
def match_charges(ctx: OperationContext, data: MatchIn) -> dict:
    return {"count": match(ctx)}


def match(ctx: OperationContext) -> int:
    """Pairs again the charges matching paired and those without invoice with the expenses not held by a person, nearest
    pairs first, and says how many charges it gave an expense to. A pair that stays as it was is not touched."""
    charges = list(
        BankCharge.objects.filter(no_invoice_needed=False, matched_by_hand=False)
        .select_for_update(of=("self",))
        .order_by("date", "created_at", "id")
    )
    if not charges:
        return 0
    held = BankCharge.objects.filter(matched_by_hand=True, expense__isnull=False).values("expense_id")
    candidates = Expense.objects.filter(
        status__in=MATCHABLE, issue_date__isnull=False, total__in={charge.amount for charge in charges}
    ).exclude(pk__in=held)
    rejected = set(BankChargeRejection.objects.filter(charge__in=charges).values_list("charge_id", "expense_id"))
    wanted = _assigned(charges, list(candidates), rejected)
    changed = [charge for charge in charges if getattr(wanted.get(charge.pk), "pk", None) != charge.expense_id]
    for charge in changed:
        _release(ctx, charge)
    for charge in changed:
        if charge.pk in wanted:
            _link(ctx, charge, wanted[charge.pk])
    return sum(1 for charge in changed if charge.pk in wanted)


def _assigned(charges: list[BankCharge], candidates: list[Expense], rejected: set) -> dict:
    """The expense each charge gets, only when it is not a guess: the one charge and the one expense that fit each other;
    among several, the one of the same day; among those, the one whose supplier the charge names. Each pair made may
    leave another without doubt, so it starts again until nothing more is certain."""
    options = _options(charges, candidates, rejected)
    by_pk = {charge.pk: charge for charge in charges}
    named = {charge.pk: _words(f"{charge.description} {charge.details}") for charge in charges}
    tests = (
        lambda charge, expense: True,
        lambda charge, expense: expense.issue_date == charge.date,
        lambda charge, expense: bool(_words(expense.supplier_name) & named[charge.pk]),
    )
    wanted: dict = {}
    while found := next((pairs for fits in tests if (pairs := _sure(options, by_pk, fits))), None):
        wanted.update(found)
        taken = {expense.pk for expense in found.values()}
        options = {pk: [e for e in cands if e.pk not in taken] for pk, cands in options.items() if pk not in found}
    return wanted


def _options(charges: list[BankCharge], candidates: list[Expense], rejected: set) -> dict:
    """The expenses each charge may go with: the same amount, issued within the window, not rejected for it."""
    by_amount: dict[int, list[Expense]] = {}
    for expense in candidates:
        by_amount.setdefault(expense.total, []).append(expense)
    return {
        charge.pk: [
            expense
            for expense in by_amount.get(charge.amount, [])
            if (charge.pk, expense.pk) not in rejected and charge.date - BEFORE <= expense.issue_date <= charge.date + AFTER
        ]
        for charge in charges
    }


def _sure(options: dict, by_pk: dict, fits) -> dict:
    """The charges with exactly one expense that ``fits``, when that expense fits no other charge."""
    claims: dict = {}
    for pk, cands in options.items():
        for expense in cands:
            if fits(by_pk[pk], expense):
                claims.setdefault(expense.pk, []).append(pk)
    sure = {}
    for pk, cands in options.items():
        fitting = [expense for expense in cands if fits(by_pk[pk], expense)]
        if len(fitting) == 1 and claims[fitting[0].pk] == [pk]:
            sure[pk] = fitting[0]
    return sure


def _release(ctx: OperationContext, charge: BankCharge) -> None:
    """Lets go of the charge's expense, taking back the payment its matching made, before it is given another."""
    if charge.expense_id is None:
        return
    unpay(ctx, charge)
    charge.expense = None
    charge.save(update_fields=["expense", "marked_paid"])
    record_event(ctx, events.CHARGE_UPDATED, {"id": str(charge.pk)})


def _link(ctx: OperationContext, charge: BankCharge, expense: Expense) -> None:
    charge.expense = expense
    pay(ctx, charge)
    charge.save(update_fields=["expense", "marked_paid"])
    record_event(ctx, events.CHARGE_UPDATED, {"id": str(charge.pk)})


def pay(ctx: OperationContext, charge: BankCharge) -> None:
    """Marks the charge's expense as paid, the money having gone out, and remembers it did when it was not paid yet."""
    charge.marked_paid = bool(Expense.objects.filter(pk=charge.expense_id, paid=False).update(paid=True))
    if charge.marked_paid:
        record_event(ctx, events.EXPENSE_PAID, {"id": str(charge.expense_id)})


def unpay(ctx: OperationContext, charge: BankCharge) -> None:
    """Takes back the payment the charge's matching made, before the charge lets go of its expense; one marked paid by a
    person stays paid."""
    if charge.marked_paid and Expense.objects.filter(pk=charge.expense_id, paid=True).update(paid=False):
        record_event(ctx, events.EXPENSE_UPDATED, {"id": str(charge.expense_id)})
    charge.marked_paid = False


def _words(text: str) -> set[str]:
    """The words of ``text`` a bank keeps in a description: upper case, without accents, of three letters or more."""
    plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().upper()
    return {word for word in _NOT_A_LETTER.split(plain) if len(word) >= 3}
