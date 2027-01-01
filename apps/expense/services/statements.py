"""Importing a bank statement, whose rows the device read from the bank's Excel or CSV, and deleting one with its charges.

Only the charges are kept. A charge already there (the same day, description and amount, counted by times) is never
kept twice, so a statement uploaded again or overlapping the last one adds only what is new.
"""

from collections import defaultdict

from live.context import OperationContext
from live.operations import on_commit, operation
from live.outbox import record_event

from apps.expense import assistant_card, events
from apps.expense.models import BankCharge, BankStatement
from apps.expense.queries.bank import MANAGE_BANK, find_statement
from apps.expense.schemas.bank import (
    StatementDeletedOut,
    StatementImportIn,
    StatementImportOut,
    StatementRefIn,
    StatementRowIn,
)
from apps.expense.services import matching, uploads


@operation(
    "expense.statement.import",
    kind="command",
    repeatable=True,  # Only its database: a charge already there is never kept twice.
    permission=MANAGE_BANK,
    input=StatementImportIn,
    output=StatementImportOut,
    expose_api=True,
    ai={
        "description": "Keeps the debits of a bank statement given one by one, in words or as a table, with a name for the "
        "statement: of each, its day, what the bank says of it and what went out of the account, in cents "
        "and above zero; never the income. One already there is not kept twice. A statement in PDF or a photo "
        "goes to `expense__statement__upload`.",
        "items": {"rows": assistant_card.statement_rows},
    },
)
def import_statement(ctx: OperationContext, data: StatementImportIn) -> dict:
    """Keeps the debits of a bank statement given row by row, with a name for the statement: each one's day, what the bank
    says and the amount that went out, in cents. Only money that went out, above zero; a debit already there (same day,
    description and amount) is not kept twice, and the new ones are matched with the expenses. A statement in PDF or a
    photo goes to expense.statement.upload."""
    new = not_there(ctx, data.rows)
    already = len(data.rows) - len(new)
    if not new:
        return {"statement": None, "added": 0, "already": already}
    statement = BankStatement(file_name=data.name)
    add_charges(statement, data.rows, new)
    record_event(ctx, events.STATEMENT_IMPORTED, {"id": str(statement.pk)})
    matching.match(ctx)
    return {"statement": statement, "added": len(new), "already": already}


def add_charges(statement: BankStatement, rows: list[StatementRowIn], new: list[StatementRowIn]) -> None:
    """Saves ``statement`` with how many charges it brought and of which days, and the ``new`` ones of its ``rows``."""
    dates = [row.date for row in rows]
    statement.charges_read, statement.period_from, statement.period_to = len(rows), min(dates), max(dates)
    statement.save()
    BankCharge.objects.bulk_create(
        BankCharge(
            statement=statement, date=row.date, description=row.description, details=row.details, amount=row.amount
        )
        for row in new
    )


def not_there(ctx: OperationContext, rows: list[StatementRowIn]) -> list[StatementRowIn]:
    """The ``rows`` that are no charge already there (the same day, description and amount, counted by times). A charge
    already there that lacked the details its row brings now is completed with them."""
    there = defaultdict(list)
    found = BankCharge.objects.filter(date__in={row.date for row in rows}, amount__in={row.amount for row in rows})
    for charge in found.order_by("created_at", "id").only("date", "description", "amount", "details"):
        there[(charge.date, charge.description, charge.amount)].append(charge)
    new = []
    for row in rows:
        same = there[(row.date, row.description, row.amount)]
        if not same:
            new.append(row)
            continue
        charge = same.pop(0)
        if row.details and not charge.details:
            BankCharge.objects.filter(pk=charge.pk).update(details=row.details)
            record_event(ctx, events.CHARGE_UPDATED, {"id": str(charge.pk)})
    return new


@operation(
    "expense.statement.delete",
    kind="command",
    repeatable=True,  # Only its database.
    permission=MANAGE_BANK,
    input=StatementRefIn,
    output=StatementDeletedOut,
    expose_api=True,
    ai={
        "description": "Deletes a bank statement, by its id, with every debit it brought. Its expenses stay in Expenses, but "
        "those its debits had marked as paid are to pay again. It cannot be undone.",
        "check": "expense.statement.get",
        "risk": "high",
        "preview": {"operation": "expense.statement.get", "fields": ["charges"]},
    },
)
def delete_statement(ctx: OperationContext, data: StatementRefIn) -> dict:
    """Deletes a bank statement, by its id, with every debit it brought; it cannot be undone. Its expenses stay, but those
    only its debits had marked as paid are to pay again, and they are free for the debits of other statements."""
    statement = find_statement(data.id, lock=True)
    statement_id, key = statement.pk, statement.file_key
    for charge in statement.charges.filter(marked_paid=True):
        matching.unpay(ctx, charge)
    statement.delete()
    if key:
        # A PDF or a photo still being read: its file goes with it.
        on_commit(lambda: uploads.forget(ctx, key))
    record_event(ctx, events.STATEMENT_DELETED, {"id": str(statement_id)})
    # Its charges' expenses are free again for the charges of the other statements.
    matching.match(ctx)
    return {"id": statement_id}
