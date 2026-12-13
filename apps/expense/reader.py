"""The reading of a document, in the worker's threads (``base.outbound``), without the ORM: it reads the document from the
store, lets go of its database connection, asks the assistant to fill the form and records what came back through
``expense.reading.record``, as the system. A reading recorded is never recorded again: the record does nothing once the
expense is no longer being read (discarded meanwhile, or read by a second try).
"""

import datetime as dt
from uuid import UUID

from live.context import Scope, system_context
from live.operations import get

from apps.expense import documents, proposal
from apps.expense.schemas import Proposal, ReadingRecordIn
from base import outbound
from base.assistant import once, reading

#: How long a reading may take before it is sent again: three tries of a minute each, and room to spare.
LEASE = dt.timedelta(minutes=5)
#: The most readings one pass sends.
BATCH = 20
#: How many times a reading is sent while the assistant answers it is busy; after them, it is given up.
MAX_ATTEMPTS = 3


def read_document(scope: Scope, expense_id: UUID, key: str, content_type: str, name: str) -> None:
    try:
        part = reading.attachment(documents.read(scope, key), content_type, name)
    except reading.NotRead as not_read:
        _record(scope, expense_id, failure=not_read.failure)
        return
    except FileNotFoundError:
        _record(scope, expense_id, failure="unreadable")
        return
    outbound.release()
    try:
        answer = once.fill(
            scope.key, messages=reading.messages(name, part), tool=proposal.TOOL, instructions=proposal.INSTRUCTIONS
        )
    except once.Failed as failed:
        _record(scope, expense_id, failure=reading.failure_of(failed.code), retriable=failed.retriable)
        return
    found = proposal.of_answer(answer)
    _record(scope, expense_id, proposed=found, failure="" if found is not None else "unreadable")


def _record(
    scope: Scope, expense_id: UUID, *, proposed: Proposal | None = None, failure: str = "", retriable: bool = False
) -> None:
    recorded = ReadingRecordIn(id=expense_id, proposal=proposed, failure=failure, retriable=retriable)
    get("expense.reading.record")(system_context(scope), recorded)
