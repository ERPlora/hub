"""Uploading a document, which makes its expense «Reading» at once, and discarding an expense not confirmed.

The document is kept once, by the SHA-256 of its bytes: the same file again, whatever its name, gives the expense it
already is and asks for no reading. The reading itself goes on in the worker (``events.REACTIONS``).
"""

import hashlib
import logging

from django.core.files.base import ContentFile
from django.core.files.storage import storages
from django.db import IntegrityError
from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, OperationError
from live.operations import atomic, on_commit, operation
from live.outbox import record_event

from apps.expense import documents, events
from apps.expense.models import Expense
from apps.expense.queries.expenses import MANAGE, detail, find_expense
from apps.expense.schemas import DiscardedOut, ExpenseRefIn, ExpenseUploadIn, ExpenseUploadOut
from base.files.create import decoded, refuse_too_large
from base.files.store import STORE_ERRORS
from base.operations import hub_id
from base.queries.files import refuse_past_the_plans_space
from base.storage import hub_prefix

logger = logging.getLogger(__name__)

ALREADY_CONFIRMED = _("This expense is already confirmed: correct it instead.")
NOT_KEPT = _("The document could not be kept. Try again in a moment.")


@operation(
    "expense.expense.upload",
    kind="command",
    repeatable=True,  # Only its database and a file kept by its fingerprint: a cut before the COMMIT runs it again.
    permission=MANAGE,
    input=ExpenseUploadIn,
    output=ExpenseUploadOut,
    expose_api=True,
)
def upload(ctx: OperationContext, data: ExpenseUploadIn) -> dict:
    """Adds to the expenses an invoice or a receipt the business received, from its PDF or its photo: it is read apart and
    waits to be reviewed. The same file again gives the expense it already is."""
    expense, existing = receive(ctx, data)
    return {"expense": detail(expense), "existing": existing}


def receive(ctx: OperationContext, data: ExpenseUploadIn) -> tuple[Expense, bool]:
    """The expense of the document ``data`` brings, made «Reading» now, or the one it already is (``True``)."""
    with translation.override(ctx.language):
        raw = decoded(data.content_base64)
        refuse_too_large(raw)
        fingerprint = hashlib.sha256(raw).hexdigest()
        existing = Expense.objects.filter(file_sha256=fingerprint).first()
        if existing is not None:
            return existing, True
        refuse_past_the_plans_space(ctx, storages["hub_files"], len(raw))
    content_type, extension = documents.sniff(raw, data.name)
    expense = Expense(file_name=data.name, file_type=content_type, file_size=len(raw), file_sha256=fingerprint)
    # By the fingerprint: an upload run again after a cut writes the same object, never a second one.
    expense.file_key = f"expense/{fingerprint}.{extension}"
    expense.resume_at = timezone.now()
    try:
        with atomic():
            expense.save(force_insert=True)
    except IntegrityError:
        # The same file uploaded at the same moment by another request: theirs is the expense.
        return Expense.objects.get(file_sha256=fingerprint), True
    keep(ctx, expense.file_key, raw)
    record_event(ctx, events.EXPENSE_UPLOADED, {"id": str(expense.pk)})
    return expense, False


def keep(ctx: OperationContext, key: str, raw: bytes) -> None:
    """Keeps ``raw`` at ``key`` of the business's file store; a store that fails says the document was not kept."""
    try:
        storages["hub_files"].save(_stored(ctx, key), ContentFile(raw))
    except STORE_ERRORS:
        with translation.override(ctx.language):
            raise OperationError(str(NOT_KEPT), code="expense.document_not_kept", status=503) from None


@operation(
    "expense.expense.discard",
    kind="command",
    repeatable=True,  # Only its database; the document goes after the COMMIT.
    permission=MANAGE,
    input=ExpenseRefIn,
    output=DiscardedOut,
    expose_api=True,
    ai={
        "description": "Deletes a received invoice or receipt that is not confirmed yet, by its id, with its document: "
        "for a duplicate or a document that is not an expense. A confirmed one is corrected instead. It cannot be "
        "undone.",
        "risk": "high",
        "does": ("delete", "remove"),
        "asks": {
            "en": ("throw away that duplicate supplier bill", "delete the expense I uploaded by mistake"),
            "es": ("quita ese gasto repetido", "ese gasto lo subí por error, quítalo"),
        },
    },
)
def discard(ctx: OperationContext, data: ExpenseRefIn) -> dict:
    """Deletes a received invoice or receipt not yet confirmed, by its id, with its document: for a duplicate or a document
    that is not an expense. A confirmed one is refused, as it is corrected instead. It cannot be undone."""
    expense = find_expense(data.id, lock=True)
    if expense.status == Expense.Status.CONFIRMED:
        with translation.override(ctx.language):
            raise Conflict(str(ALREADY_CONFIRMED), code="expense.already_confirmed")
    key, expense_id = expense.file_key, expense.pk
    expense.delete()
    on_commit(lambda: forget(ctx, key))
    record_event(ctx, events.EXPENSE_DISCARDED, {"id": str(expense_id)})
    return {"id": expense_id}


def _stored(ctx: OperationContext, key: str) -> str:
    return f"{hub_prefix(hub_id(ctx.scope))}/{key}"


def forget(ctx: OperationContext, key: str) -> None:
    """Deletes the file at ``key``, after the COMMIT that let go of it."""
    try:
        storages["hub_files"].delete(_stored(ctx, key))
    except STORE_ERRORS:
        # Its record is gone; a file left behind only takes space, and support can clear it.
        logger.exception("expense: the file %s could not be deleted", key)
