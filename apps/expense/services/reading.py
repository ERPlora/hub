"""Reading a document, as the system: sending it to be read once its upload is committed, recording what was read and
sending again the readings whose lease ran out; and a person's «Read again» of one that waiting may have mended.

A reading is sent under a lease (``resume_at``): whoever sends it moves the lease forward in the same transaction, rows
already taken by another are skipped, and the work itself runs after the COMMIT in the worker's threads
(``base.outbound``), never holding a transaction while the model answers.
"""

import datetime as dt

from django.db.models import F, QuerySet
from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import INTERNAL, operation
from live.outbox import record_event

from apps.expense import events, reader
from apps.expense.models import Expense
from apps.expense.queries.expenses import MANAGE, SYSTEM, detail, find_expense
from apps.expense.schemas import CountOut, ExpenseOut, ExpenseRefIn, NothingIn, ReadingRecordIn
from apps.expense.services.edits import write
from base import outbound

#: How long a reading may take before it is sent again: three tries of a minute each, and room to spare.
LEASE = dt.timedelta(minutes=5)
#: The most readings one pass sends.
BATCH = 20
#: How many times a reading is sent while the assistant answers it is busy; after them, it is left to fill by hand.
MAX_ATTEMPTS = 3
#: The reasons a person may have a document read again: waiting may have mended them.
READ_AGAIN = ("unavailable", "quota")
NOT_READ_AGAIN = _("This document cannot be read again: fill in the expense by hand.")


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
    spent = [expense for expense in due if expense.reading_attempts >= MAX_ATTEMPTS]
    sent = [expense for expense in due if expense.reading_attempts < MAX_ATTEMPTS]
    for expense in spent:
        # Sent its last time and never came back (the worker stopped each time): left to fill by hand.
        _recorded(ctx, expense, "unavailable")
    Expense.objects.filter(pk__in=[expense.pk for expense in sent]).update(
        resume_at=now + LEASE, reading_attempts=F("reading_attempts") + 1
    )
    for expense in sent:
        outbound.after_commit(
            reader.read_document, ctx.scope, expense.pk, expense.file_key, expense.file_type, expense.file_name
        )
    return len(sent)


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
    if expense is None or (data.retriable and expense.reading_attempts < MAX_ATTEMPTS):
        # Gone, or the assistant was busy: the lease running out sends it again.
        return {"count": 0}
    if data.proposal is not None:
        write(expense, data.proposal.model_dump(exclude_none=True))
    _recorded(ctx, expense, data.failure)
    return {"count": 1}


def _recorded(ctx: OperationContext, expense: Expense, failure: str) -> None:
    expense.status, expense.reading_failure, expense.resume_at = Expense.Status.TO_REVIEW, failure, None
    expense.save()
    record_event(ctx, events.EXPENSE_READ, {"id": str(expense.pk)})


@operation(
    "expense.reading.retry",
    kind="command",
    permission=MANAGE,
    input=ExpenseRefIn,
    output=ExpenseOut,
    expose_api=True,
    ai=INTERNAL,
)
def retry(ctx: OperationContext, data: ExpenseRefIn) -> dict:
    """Sends again a document whose reading waiting may have mended (an assistant that did not answer, the month's
    messages used up)."""
    expense = find_expense(data.id, lock=True)
    if expense.status != Expense.Status.TO_REVIEW or expense.reading_failure not in READ_AGAIN:
        with translation.override(ctx.language):
            raise Conflict(str(NOT_READ_AGAIN), code="expense.not_read_again")
    expense.status, expense.reading_failure = Expense.Status.READING, ""
    expense.reading_attempts, expense.resume_at = 0, timezone.now()
    expense.save()
    record_event(ctx, events.EXPENSE_UPDATED, {"id": str(expense.pk)})
    _send(ctx, Expense.objects.filter(pk=expense.pk))
    return detail(find_expense(expense.pk))
