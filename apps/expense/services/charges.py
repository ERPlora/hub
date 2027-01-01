"""What a person does with a bank charge: uploads its invoice, which becomes an expense tied to it, or links it with an
expense already in Expenses; says it needs none, or that it does after all; or lets go of an expense that is not its
own, never offered to it again. Each change looks for matches again, since an expense let go may suit another charge."""

from live.context import OperationContext
from live.operations import operation
from live.outbox import record_event

from apps.expense import events
from apps.expense.models import BankCharge, BankChargeRejection, Expense
from apps.expense.queries.bank import MANAGE_BANK, charge_row, find_charge
from apps.expense.queries.card_records import refuse_taken
from apps.expense.queries.expenses import find_expense
from apps.expense.schemas.bank import ChargeLinkIn, ChargeOut, ChargeRefIn, ChargeUploadIn, ChargeUploadOut
from apps.expense.services import matching, uploads


def _changed(ctx: OperationContext, charge: BankCharge) -> dict:
    charge.save()
    record_event(ctx, events.CHARGE_UPDATED, {"id": str(charge.pk)})
    matching.match(ctx)
    return charge_row(find_charge(charge.pk))


@operation(
    "expense.charge.mark_not_needed",
    kind="command",
    repeatable=True,  # Only its database.
    permission=MANAGE_BANK,
    input=ChargeRefIn,
    output=ChargeOut,
    expose_api=True,
    ai={
        "description": "Notes that a bank debit, by its id, comes with no invoice: a bank fee, a tax, a payroll, a transfer. "
        "If it went with an expense, it lets go of it.",
        "check": "expense.charge.get",
    },
)
def mark_not_needed(ctx: OperationContext, data: ChargeRefIn) -> dict:
    charge = find_charge(data.id, lock=True)
    matching.unpay(ctx, charge)
    charge.no_invoice_needed, charge.expense, charge.matched_by_hand = True, None, False
    return _changed(ctx, charge)


@operation(
    "expense.charge.mark_needed",
    kind="command",
    repeatable=True,  # Only its database.
    permission=MANAGE_BANK,
    input=ChargeRefIn,
    output=ChargeOut,
    expose_api=True,
    ai={
        "description": "Takes back that a bank debit, by its id, comes with no invoice: it looks for its expense again and, "
        "without one, it lacks its invoice.",
        "check": "expense.charge.get",
    },
)
def mark_needed(ctx: OperationContext, data: ChargeRefIn) -> dict:
    charge = find_charge(data.id, lock=True)
    charge.no_invoice_needed = False
    return _changed(ctx, charge)


@operation(
    "expense.charge.unmatch",
    kind="command",
    repeatable=True,  # Only its database.
    permission=MANAGE_BANK,
    input=ChargeRefIn,
    output=ChargeOut,
    expose_api=True,
    ai={
        "description": "Lets go of the expense tied to a bank debit, by the debit's id, because it is not its own: it is never "
        "offered for that debit again. The expense stays in Expenses.",
        "check": "expense.charge.get",
    },
)
def unmatch(ctx: OperationContext, data: ChargeRefIn) -> dict:
    charge = find_charge(data.id, lock=True)
    if charge.expense_id is not None:
        BankChargeRejection.objects.get_or_create(charge=charge, expense_id=charge.expense_id)
    matching.unpay(ctx, charge)
    charge.expense, charge.matched_by_hand = None, False
    return _changed(ctx, charge)


@operation(
    "expense.charge.upload_invoice",
    kind="command",
    repeatable=True,  # Only its database and a file kept by its fingerprint.
    permission=MANAGE_BANK,
    input=ChargeUploadIn,
    output=ChargeUploadOut,
    expose_api=True,
    ai={
        "description": "Adds the invoice of a bank debit, by the debit's id, from its PDF or its photo: it becomes an expense, "
        "already paid, tied to that debit, and is read to be reviewed.",
        "check": "expense.charge.get",
    },
)
def upload_invoice(ctx: OperationContext, data: ChargeUploadIn) -> dict:
    charge = find_charge(data.id, lock=True)
    expense, existing = uploads.receive(ctx, data)
    return {"charge": _tie(ctx, charge, expense), "existing": existing}


@operation(
    "expense.charge.link",
    kind="command",
    repeatable=True,  # Only its database.
    permission=MANAGE_BANK,
    input=ChargeLinkIn,
    output=ChargeOut,
    expose_api=True,
    ai={
        "description": "Ties a bank debit to an expense already in Expenses, by both ids, when the Hub did not pair them; "
        "`expense__charge__candidates` gives the expenses it can go with. The expense counts as paid.",
        "check": "expense.charge.link_check",
    },
)
def link(ctx: OperationContext, data: ChargeLinkIn) -> dict:
    charge = find_charge(data.id, lock=True)
    return _tie(ctx, charge, find_expense(data.expense_id, lock=True))


def _tie(ctx: OperationContext, charge: BankCharge, expense: Expense) -> dict:
    """Ties ``charge`` with ``expense`` as a pair the person made, which pays the expense as a matching would."""
    refuse_taken(ctx, charge, expense)
    BankChargeRejection.objects.filter(charge=charge, expense=expense).delete()
    if charge.expense_id != expense.pk:
        matching.unpay(ctx, charge)
        charge.expense = expense
        matching.pay(ctx, charge)
    charge.no_invoice_needed, charge.matched_by_hand = False, True
    return _changed(ctx, charge)
