"""Matching the bank charges without an invoice with the expenses uploaded, as QuickBooks suggests a match: the same
amount, the expense issued between 90 days before and 20 days after the charge, one charge per expense. The supplier's
name in the charge's description, then the nearest date, break a tie; an expense a person rejected for a charge is
never offered to it again. The oldest charge chooses first.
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
    """Gives each charge without invoice the best expense left, and says how many it matched."""
    waiting = list(
        BankCharge.objects.filter(expense__isnull=True, no_invoice_needed=False)
        .select_for_update(of=("self",))
        .order_by("date", "created_at", "id")
    )
    if not waiting:
        return 0
    free = list(
        Expense.objects.filter(
            status__in=MATCHABLE,
            bank_charge__isnull=True,
            issue_date__isnull=False,
            total__in={charge.amount for charge in waiting},
        )
    )
    rejected = set(BankChargeRejection.objects.filter(charge__in=waiting).values_list("charge_id", "expense_id"))
    matched = 0
    for charge in waiting:
        best = _best(charge, [expense for expense in free if (charge.pk, expense.pk) not in rejected])
        if best is None:
            continue
        free.remove(best)
        charge.expense = best
        pay(ctx, charge)
        charge.save(update_fields=["expense", "marked_paid"])
        record_event(ctx, events.CHARGE_UPDATED, {"id": str(charge.pk)})
        matched += 1
    return matched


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


def _best(charge: BankCharge, expenses: list[Expense]) -> Expense | None:
    fitting = [
        expense
        for expense in expenses
        if expense.total == charge.amount and charge.date - BEFORE <= expense.issue_date <= charge.date + AFTER
    ]
    if not fitting:
        return None
    named = _words(f"{charge.description} {charge.details}")
    return min(
        fitting,
        key=lambda expense: (
            -len(_words(expense.supplier_name) & named),
            abs((expense.issue_date - charge.date).days),
            expense.created_at,
            expense.pk,
        ),
    )


def _words(text: str) -> set[str]:
    """The words of ``text`` a bank keeps in a description: upper case, without accents, of three letters or more."""
    plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().upper()
    return {word for word in _NOT_A_LETTER.split(plain) if len(word) >= 3}
