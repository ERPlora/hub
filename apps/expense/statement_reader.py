"""The reading of a bank statement in PDF or a photo, in the worker's threads (``base.outbound``), without the ORM, as a
document of an expense is read (``reader.py``): the file from the store, the connection let go, the assistant asked to
call ``record_bank_movements`` once, and what came back recorded through ``expense.statement.record``.

Arguments that do not parse are an answer cut short (a long statement past what one answer holds): nothing of it is
kept, so a statement is never saved with rows missing.
"""

import datetime as dt
import json
from decimal import Decimal, InvalidOperation
from typing import Any
from uuid import UUID

from live.context import Scope, system_context
from live.operations import get

from apps.expense import documents, reader
from apps.expense.schemas.bank import StatementRecordIn
from base import outbound
from base.assistant import once
from base.assistant.once import Answer

NAME = "record_bank_movements"
TOOL = {
    "type": "function",
    "name": NAME,
    "description": "Records every movement of a bank statement, in the order printed.",
    "parameters": {
        "type": "object",
        "properties": {
            "movements": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "date": {"type": "string", "description": "The operation date, YYYY-MM-DD."},
                        "description": {"type": "string", "description": "The movement's description, as printed."},
                        "amount": {
                            "type": "number",
                            "description": "In euros with its cents, negative when money went out: -121.50.",
                        },
                    },
                    "required": ["date", "description", "amount"],
                },
            },
        },
        "required": ["movements"],
    },
}
INSTRUCTIONS = (
    "The attached document is a statement of a business's bank account. Call record_bank_movements once with every "
    "movement of every page, in the order printed: its operation date, its description as printed and its amount in "
    "euros, negative for money that went out and positive for money that came in. Leave out balances, totals and "
    "headers. Never guess a movement you cannot read."
)


class Cut(Exception):
    """The answer's arguments do not parse: it came back cut short."""


def movements_of(answer: Answer) -> list[dict] | None:
    """The movements the answer read, each whole (day, description, signed cents); ``None`` without the tool's call."""
    call = next((call for call in answer.calls if call["name"] == NAME), None)
    if call is None:
        return None
    try:
        arguments = json.loads(call["arguments"])
    except ValueError:
        raise Cut from None
    listed = arguments.get("movements") if isinstance(arguments, dict) else None
    found = (_movement(item) for item in (listed if isinstance(listed, list) else []))
    return [movement for movement in found if movement is not None]


def _movement(item: Any) -> dict | None:
    if not isinstance(item, dict):
        return None
    try:
        day = dt.date.fromisoformat(str(item.get("date")))
        cents = int((Decimal(str(item["amount"])) * 100).quantize(Decimal(1)))
    except (KeyError, ValueError, InvalidOperation):
        return None
    return {"date": day.isoformat(), "description": str(item.get("description") or "").strip(), "amount": cents}


def read_statement(scope: Scope, statement_id: UUID, key: str, content_type: str, name: str) -> None:
    try:
        part = documents.attachment(documents.read(scope, key), content_type, name)
    except documents.NotRead as not_read:
        _record(scope, statement_id, failure=not_read.failure)
        return
    except FileNotFoundError:
        _record(scope, statement_id, failure="unreadable")
        return
    outbound.release()
    try:
        answer = once.fill(scope.key, messages=reader.messages(name, part), tool=TOOL, instructions=INSTRUCTIONS)
        found = movements_of(answer)
    except once.Failed as failed:
        _record(scope, statement_id, failure=reader.failure_of(failed.code), retriable=failed.retriable)
        return
    except Cut:
        _record(scope, statement_id, failure="cut")
        return
    _record(scope, statement_id, movements=found, failure="" if found is not None else "unreadable")


def _record(
    scope: Scope, statement_id: UUID, *, movements: list[dict] | None = None, failure: str = "", retriable: bool = False
) -> None:
    recorded = StatementRecordIn(id=statement_id, movements=movements, failure=failure, retriable=retriable)
    get("expense.statement.record")(system_context(scope), recorded)
