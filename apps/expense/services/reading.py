"""Reading a document, as the system: sending it to be read once its upload is committed, recording what was read and
sending again the readings whose lease ran out.

A reading is sent under a lease (``resume_at``): whoever sends it moves the lease forward in the same transaction, rows
already taken by another are skipped, and the work itself runs after the COMMIT in the worker's threads
(``base.outbound``), never holding a transaction while the model answers.
"""

import datetime as dt

from django.db.models import QuerySet
from django.utils import timezone
from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.outbox import record_event

from apps.expense import events, reader
from apps.expense.models import Expense
from apps.expense.queries.expenses import SYSTEM
from apps.expense.schemas import CountOut, ExpenseRefIn, NothingIn, ReadingRecordIn
from apps.expense.services.edits import write
from base import outbound

#: How long a reading may take before it is sent again: three tries of a minute each, and room to spare.
LEASE = dt.timedelta(minutes=5)
#: The most readings one pass sends.
BATCH = 20


@operation(
    "expense.reading.start",
    kind="command",
    permission=SYSTEM,
    input=ExpenseRefIn,
    output=CountOut,
    ai=INTERNAL,
)
def start(ctx: OperationContext, data: ExpenseRefIn) -> dict:
    return {"count": _send(ctx, Expense.objects.filter(pk=data.id))}


@operation(
    "expense.reading.resume_due",
    kind="command",
    permission=SYSTEM,
    input=NothingIn,
    output=CountOut,
    ai=INTERNAL,
)
def resume_due(ctx: OperationContext, data: NothingIn) -> dict:
    return {"count": _send(ctx, Expense.objects.all())}


def _send(ctx: OperationContext, rows: QuerySet[Expense]) -> int:
    now = timezone.now()
    due = list(
        rows.filter(status=Expense.Status.READING, resume_at__lte=now)
        .select_for_update(skip_locked=True, of=("self",))
        .order_by("resume_at", "id")[:BATCH]
    )
    Expense.objects.filter(pk__in=[expense.pk for expense in due]).update(resume_at=now + LEASE)
    for expense in due:
        outbound.after_commit(
            reader.read_document, ctx.scope, expense.pk, expense.file_key, expense.file_type, expense.file_name
        )
    return len(due)


@operation(
    "expense.reading.record",
    kind="command",
    permission=SYSTEM,
    input=ReadingRecordIn,
    output=CountOut,
    ai=INTERNAL,
)
def record(ctx: OperationContext, data: ReadingRecordIn) -> dict:
    """What was read, or why it was not, on an expense still being read; nothing on any other."""
    expense = (
        Expense.objects.select_for_update(of=("self",)).filter(pk=data.id, status=Expense.Status.READING).first()
    )
    if expense is None:
        return {"count": 0}
    if data.proposal is not None:
        write(expense, data.proposal.model_dump(exclude_none=True))
    expense.status, expense.reading_failure, expense.resume_at = Expense.Status.TO_REVIEW, data.failure, None
    expense.save()
    record_event(ctx, events.EXPENSE_READ, {"id": str(expense.pk)})
    return {"count": 1}
