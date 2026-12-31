"""What the assistant's cards read before a write on the bank or on a reading (``READ ONLY``): the charge or the
statement it acts on, in words, and the refusals the write itself would give, so that none is drawn for nothing."""

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import INTERNAL, operation

from apps.expense import assistant_card
from apps.expense.models import BankCharge, Expense
from apps.expense.queries.bank import VIEW_BANK, find_charge, find_statement
from apps.expense.queries.expenses import VIEW, find_expense
from apps.expense.schemas import ExpenseRefIn
from apps.expense.schemas.bank import ChargeLinkIn, ChargeNameOut, ChargeRefIn, FoundOut, StatementNameOut, StatementRefIn

INVOICE_TAKEN = _("That invoice already goes with another charge.")
NOT_READ_AGAIN = _("This document cannot be read again: fill in the expense by hand.")
#: The reasons a person may have a document read again: waiting may have mended them.
READ_AGAIN = ("unavailable", "quota")


@operation(
    "expense.charge.get", kind="query", permission=VIEW_BANK, input=ChargeRefIn, output=ChargeNameOut, ai=INTERNAL
)
def charge_get(ctx: OperationContext, data: ChargeRefIn) -> dict:
    charge = find_charge(data.id)
    words = assistant_card.charge_words(
        ctx, date=charge.date, description=charge.description, details=charge.details, amount=charge.amount
    )
    return {"id": charge.pk, "name": words}


@operation(
    "expense.statement.get",
    kind="query",
    permission=VIEW_BANK,
    input=StatementRefIn,
    output=StatementNameOut,
    ai=INTERNAL,
)
def statement_get(ctx: OperationContext, data: StatementRefIn) -> dict:
    statement = find_statement(data.id)
    return {"id": statement.pk, "name": statement.file_name, "charges": statement.charges.count()}


@operation(
    "expense.charge.link_check", kind="query", permission=VIEW_BANK, input=ChargeLinkIn, output=FoundOut, ai=INTERNAL
)
def link_check(ctx: OperationContext, data: ChargeLinkIn) -> dict:
    charge = find_charge(data.id)
    refuse_taken(ctx, charge, find_expense(data.expense_id))
    return {"id": charge.pk}


@operation(
    "expense.reading.retry_check", kind="query", permission=VIEW, input=ExpenseRefIn, output=FoundOut, ai=INTERNAL
)
def retry_check(ctx: OperationContext, data: ExpenseRefIn) -> dict:
    expense = find_expense(data.id)
    refuse_read_again(ctx, expense)
    return {"id": expense.pk}


def refuse_taken(ctx: OperationContext, charge: BankCharge, expense: Expense) -> None:
    """Refuses an ``expense`` that goes with a charge other than ``charge``."""
    if BankCharge.objects.filter(expense=expense).exclude(pk=charge.pk).exists():
        with translation.override(ctx.language):
            raise Conflict(str(INVOICE_TAKEN), code="expense.invoice_taken")


def refuse_read_again(ctx: OperationContext, expense: Expense) -> None:
    """Refuses to read again an ``expense`` whose reading waiting would not mend."""
    if expense.status != Expense.Status.TO_REVIEW or expense.reading_failure not in READ_AGAIN:
        with translation.override(ctx.language):
            raise Conflict(str(NOT_READ_AGAIN), code="expense.not_read_again")
