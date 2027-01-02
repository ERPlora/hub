"""The catalogue of operations, for the assistant that works from the browser."""

import json

from django.utils import translation
from live.assistant import ToolOutcome
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload, NotFound, OperationError, PermissionDenied
from live.operations import operation, registry

from base import operation_words, operations_told
from base.apps_on import active_apps
from base.cards import card_reads
from base import cards
from base.business import currency_decimals
from base.operations import business_currency
from base.permissions import VIEW_HOME
from base.schemas.operations import (
    OperationDescribeIn,
    OperationDescribeOut,
    OperationIndexIn,
    OperationIndexOut,
    OperationNameIn,
    OperationNameOut,
    OperationPreviewIn,
    OperationPreviewOut,
    OperationWordsIn,
    OperationWordsOut,
)

from .app_help import ready_apps


@operation(
    "base.operation.index",
    kind="query",
    permission=VIEW_HOME,
    input=OperationIndexIn,
    output=OperationIndexOut,
    not_for_models="system",
)
def operation_index(ctx: OperationContext, data: OperationIndexIn) -> dict:
    """The index of the operations with a route of the platform and of the apps on in the business: a line per app, its
    operations by entity, the writes marked.

    Whatever the person may do: the API refuses the rest. Read an app's contracts with base.operation.describe."""
    return {"index": operations_told.current().index(active_apps(ctx.scope), helped=ready_apps())}


@operation(
    "base.operation.describe",
    kind="query",
    permission=VIEW_HOME,
    input=OperationDescribeIn,
    output=OperationDescribeOut,
    not_for_models="system",
)
def operation_describe(ctx: OperationContext, data: OperationDescribeIn) -> dict:
    """The contracts of an app's operations: what each is for and the JSON Schema of what it takes and answers, with the
    app's other operations listed to ask for next.

    Only the operations with a route; empty asks for all of the app's, within a limit of size."""
    return operations_told.current().describe(data.app, data.operations)


@operation(
    "base.operation.words",
    kind="query",
    permission=VIEW_HOME,
    input=OperationWordsIn,
    output=OperationWordsOut,
    not_for_models="system",
)
def operation_words_get(ctx: OperationContext, data: OperationWordsIn) -> dict:
    """How the screens name each datum an operation takes, in the person's language. Also whether the operation is
    dangerous, which numbers of its answer are amounts or days of the week, the name of each code of a closed list of
    its answer, and the business's currency its amounts are said in.

    For drawing the confirmation card of a write before the person says yes."""
    currency = business_currency(ctx.scope)
    with translation.override(ctx.language):
        return {
            "risk": operation_words.risk_of(data.operation),
            "fields": operation_words.words_of(data.operation),
            "answer": operation_words.answered_marks(data.operation),
            "names": operation_words.answered_names(data.operation),
            "money": {"currency": currency, "decimals": currency_decimals(currency)},
        }


@operation(
    "base.operation.name",
    kind="query",
    permission=VIEW_HOME,
    input=OperationNameIn,
    output=OperationNameOut,
    not_for_models="system",
)
def operation_name(ctx: OperationContext, data: OperationNameIn) -> dict:
    """The name of the record a datum of an operation names (a product by its id, say), read as the person by the read
    its schema marks; nothing else of the record."""
    refers = operation_words.record_read(data.operation, data.datum)
    if refers is None:
        raise NotFound(f'The datum "{data.datum}" of "{data.operation}" names no record.', code="base.operation_datum_unnamed")
    beside = {name: data.beside[name] for name in refers["within"] if data.beside.get(name) not in (None, "")}
    read = registry[refers["read"]]
    failure, answer = card_reads.run(ctx, registry[data.operation], read, {**beside, refers["param"]: data.value})
    said = {} if failure is not None else answer.model_dump(mode="json")
    names = (said.get(name) for name in refers["name"])
    return {"name": next((name for name in names if isinstance(name, str) and name.strip()), None)}


@operation(
    "base.operation.preview",
    kind="query",
    permission=VIEW_HOME,
    input=OperationPreviewIn,
    output=OperationPreviewOut,
    not_for_models="system",
)
def operation_preview(ctx: OperationContext, data: OperationPreviewIn) -> dict:
    """What a dangerous write will do with the data given, datum by datum as its card says it before the person's yes;
    none when its app declares no preview.

    Read as the person, with the write's permission. One that cannot be read is refused with the read's own error, so
    nothing is confirmed blind."""
    failure, preview = cards.will_do(ctx, operation_words.named(data.operation), data.input)
    if failure is not None:
        raise _refusal(failure)
    return {"preview": preview}


def _refusal(failure: ToolOutcome) -> OperationError:
    """The read's refusal as the API says it: 403 when the person may not, 422 when the data do not fit, 409 otherwise
    (the outcome keeps the read's code, not its status)."""
    error = json.loads(failure.content)["error"]
    message, fields = error["message"], error.get("fields")
    if failure.outcome == "refused":
        return PermissionDenied(message, code=failure.code)
    if failure.code == InvalidPayload.code:
        return InvalidPayload(message, fields=fields)
    return Conflict(message, code=failure.code, fields=fields)
