"""A bank statement in PDF or a photo: uploading it, which leaves it «Reading» with its file kept, and its reading, as
the system, in the worker (``statement_reader.py``), under a lease as an expense's (``services/reading.py``). Only its
charges are kept; the file goes after the COMMIT that records the reading, read or not."""

import hashlib
import logging

from django.core.files.base import ContentFile
from django.core.files.storage import storages
from django.db import IntegrityError
from django.db.models import F, QuerySet
from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, OperationError
from live.operations import INTERNAL, atomic, on_commit, operation
from live.outbox import record_event

from apps.expense import documents, events, statement_reader
from apps.expense.reader import BATCH, LEASE, MAX_ATTEMPTS
from apps.expense.models import BankStatement
from apps.expense.queries.bank import MANAGE_BANK
from apps.expense.queries.expenses import SYSTEM
from apps.expense.schemas import CountOut, ExpenseUploadIn
from apps.expense.schemas.bank import StatementRecordIn, StatementRefIn, StatementRowIn, StatementUploadOut
from apps.expense.services import matching, statements
from base import outbound
from base.files.create import decoded, refuse_too_large
from base.files.store import STORE_ERRORS
from base.operations import hub_id
from base.queries.files import refuse_past_the_plans_space
from base.storage import hub_prefix

logger = logging.getLogger(__name__)

UNSUPPORTED = _("A statement is read from a PDF or a photo; an Excel or a CSV is imported as it is.")
NOT_KEPT = _("The statement could not be kept. Try again in a moment.")


def _stored(ctx: OperationContext, key: str) -> str:
    return f"{hub_prefix(hub_id(ctx.scope))}/{key}"


@operation(
    "expense.statement.upload",
    kind="command",
    repeatable=True,  # Only its database and a file kept by its fingerprint.
    permission=MANAGE_BANK,
    input=ExpenseUploadIn,
    output=StatementUploadOut,
    expose_api=True,
    ai=INTERNAL,
)
def upload(ctx: OperationContext, data: ExpenseUploadIn) -> dict:
    with translation.override(ctx.language):
        raw = decoded(data.content_base64)
        refuse_too_large(raw)
        fingerprint = hashlib.sha256(raw).hexdigest()
        existing = BankStatement.objects.filter(file_sha256=fingerprint).first()
        if existing is not None:
            return {"statement": existing, "existing": True}
        content_type, extension = documents.sniff(raw, data.name)
        if content_type != "application/pdf" and not content_type.startswith("image/"):
            raise Conflict(str(UNSUPPORTED), code="expense.statement_unsupported")
        refuse_past_the_plans_space(ctx, storages["hub_files"], len(raw))
    statement = BankStatement(
        file_name=data.name, file_type=content_type, file_sha256=fingerprint, status=BankStatement.Status.READING,
        file_key=f"expense/statements/{fingerprint}.{extension}", resume_at=timezone.now(),
    )
    try:
        with atomic():
            statement.save(force_insert=True)
    except IntegrityError:
        return {"statement": BankStatement.objects.get(file_sha256=fingerprint), "existing": True}
    _keep(ctx, statement.file_key, raw)
    record_event(ctx, events.STATEMENT_UPLOADED, {"id": str(statement.pk)})
    return {"statement": statement, "existing": False}


def _keep(ctx: OperationContext, key: str, raw: bytes) -> None:
    try:
        storages["hub_files"].save(_stored(ctx, key), ContentFile(raw))
    except STORE_ERRORS:
        with translation.override(ctx.language):
            raise OperationError(str(NOT_KEPT), code="expense.document_not_kept", status=503) from None


@operation("expense.statement.read_start", kind="command", permission=SYSTEM, input=StatementRefIn, output=CountOut, ai=INTERNAL)
def start(ctx: OperationContext, data: StatementRefIn) -> dict:
    return {"count": send_due(ctx, BankStatement.objects.filter(pk=data.id))}


def send_due(ctx: OperationContext, rows: QuerySet[BankStatement]) -> int:
    """Sends to be read the statements of ``rows`` whose lease ran out; one sent its last time is left not read."""
    now = timezone.now()
    due = list(
        rows.filter(status=BankStatement.Status.READING, resume_at__lte=now)
        .select_for_update(skip_locked=True)
        .order_by("resume_at", "id")[:BATCH]
    )
    sent = [statement for statement in due if statement.reading_attempts < MAX_ATTEMPTS]
    for statement in due:
        if statement.reading_attempts >= MAX_ATTEMPTS:
            _not_read(ctx, statement, "unavailable")
    BankStatement.objects.filter(pk__in=[statement.pk for statement in sent]).update(
        resume_at=now + LEASE, reading_attempts=F("reading_attempts") + 1
    )
    for statement in sent:
        outbound.after_commit(
            statement_reader.read_statement, ctx.scope, statement.pk, statement.file_key, statement.file_type,
            statement.file_name,
        )
    return len(sent)


@operation("expense.statement.record", kind="command", permission=SYSTEM, input=StatementRecordIn, output=CountOut, ai=INTERNAL)
def record(ctx: OperationContext, data: StatementRecordIn) -> dict:
    """What was read of a statement still being read, or why it was not; nothing on any other."""
    statement = BankStatement.objects.select_for_update().filter(pk=data.id, status=BankStatement.Status.READING).first()
    if statement is None or (data.retriable and statement.reading_attempts < MAX_ATTEMPTS):
        return {"count": 0}
    rows = [
        StatementRowIn(date=movement.date, description=movement.description, amount=-movement.amount)
        for movement in data.movements or []
        if movement.amount < 0
    ]
    if data.movements is not None and not rows:
        _not_read(ctx, statement, "empty")
    elif rows:
        statement.status, statement.resume_at = BankStatement.Status.READ, None
        statements.add_charges(statement, rows, statements.not_there(rows))
        _done(ctx, statement)
        matching.match(ctx)
    else:
        _not_read(ctx, statement, data.failure or "unreadable")
    return {"count": 1}


def _not_read(ctx: OperationContext, statement: BankStatement, failure: str) -> None:
    statement.status, statement.reading_failure, statement.resume_at = BankStatement.Status.NOT_READ, failure, None
    statement.save()
    _done(ctx, statement)


def _done(ctx: OperationContext, statement: BankStatement) -> None:
    key = statement.file_key
    record_event(ctx, events.STATEMENT_READ, {"id": str(statement.pk)})
    on_commit(lambda: _forget(ctx, key))


def _forget(ctx: OperationContext, key: str) -> None:
    try:
        storages["hub_files"].delete(_stored(ctx, key))
    except STORE_ERRORS:
        # The statement is read; a file left behind only takes space, and support can clear it.
        logger.exception("expense: the statement %s could not be deleted", key)
