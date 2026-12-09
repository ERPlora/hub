"""Importing a bank statement, whose rows the device read from the bank's Excel or CSV, and deleting one with its charges.

Only the charges are kept. A charge already there (the same day, description and amount, counted by times) is never
kept twice, so a statement uploaded again or overlapping the last one adds only what is new.
"""

from collections import Counter

from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.outbox import record_event

from apps.expense import events
from apps.expense.models import BankCharge, BankStatement
from apps.expense.queries.bank import MANAGE_BANK, find_statement
from apps.expense.schemas.bank import (
    StatementDeletedOut,
    StatementImportIn,
    StatementImportOut,
    StatementRefIn,
    StatementRowIn,
)
from apps.expense.services import matching


@operation(
    "expense.statement.import",
    kind="command",
    repeatable=True,  # Only its database: a charge already there is never kept twice.
    permission=MANAGE_BANK,
    input=StatementImportIn,
    output=StatementImportOut,
    expose_api=True,
    ai=INTERNAL,
)
def import_statement(ctx: OperationContext, data: StatementImportIn) -> dict:
    new = _not_there(data.rows)
    already = len(data.rows) - len(new)
    if not new:
        return {"statement": None, "added": 0, "already": already}
    dates = [row.date for row in data.rows]
    statement = BankStatement.objects.create(
        file_name=data.name, charges_read=len(data.rows), period_from=min(dates), period_to=max(dates)
    )
    BankCharge.objects.bulk_create(
        BankCharge(statement=statement, date=row.date, description=row.description, amount=row.amount) for row in new
    )
    record_event(ctx, events.STATEMENT_IMPORTED, {"id": str(statement.pk)})
    matching.match(ctx)
    return {"statement": statement, "added": len(new), "already": already}


def _not_there(rows: list[StatementRowIn]) -> list[StatementRowIn]:
    there = Counter(
        BankCharge.objects.filter(
            date__in={row.date for row in rows}, amount__in={row.amount for row in rows}
        ).values_list("date", "description", "amount")
    )
    new = []
    for row in rows:
        key = (row.date, row.description, row.amount)
        if there[key]:
            there[key] -= 1
        else:
            new.append(row)
    return new


@operation(
    "expense.statement.delete",
    kind="command",
    repeatable=True,  # Only its database.
    permission=MANAGE_BANK,
    input=StatementRefIn,
    output=StatementDeletedOut,
    expose_api=True,
    ai=INTERNAL,
)
def delete_statement(ctx: OperationContext, data: StatementRefIn) -> dict:
    statement = find_statement(data.id, lock=True)
    statement_id = statement.pk
    statement.delete()
    record_event(ctx, events.STATEMENT_DELETED, {"id": str(statement_id)})
    # Its charges' expenses are free again for the charges of the other statements.
    matching.match(ctx)
    return {"id": statement_id}
