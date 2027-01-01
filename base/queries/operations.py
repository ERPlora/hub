"""The catalogue of operations, for the assistant that works from the browser."""

import json

from django.utils import translation
from live.assistant import ToolOutcome
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload, NotFound, OperationError, PermissionDenied
from live.operations import Hidden, operation, registry

from base import operation_form, operation_words, operations_told
from base.apps_on import active_apps
from base.cards import card_reads
from base import cards
from base.business import currency_decimals
from base.operations import business_currency
from base.permissions import VIEW_HOME
from base.schemas.operations import (
    OperationDescribeIn,
    OperationDescribeOut,
    OperationFormIn,
    OperationFormOut,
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
    ai=Hidden(reason="system"),
)
def operation_index(ctx: OperationContext, data: OperationIndexIn) -> dict:
    """The operations with a route of the platform and of the apps on in the business, whatever the person may do: the API
    says no to the rest."""
    return {"index": operations_told.current().index(active_apps(ctx.scope), helped=ready_apps())}


@operation(
    "base.operation.describe",
    kind="query",
    permission=VIEW_HOME,
    input=OperationDescribeIn,
    output=OperationDescribeOut,
    ai=Hidden(reason="system"),
)
def operation_describe(ctx: OperationContext, data: OperationDescribeIn) -> dict:
    """What the operations of an app take and answer."""
    return operations_told.current().describe(data.app, data.operations)


@operation(
    "base.operation.words",
    kind="query",
    permission=VIEW_HOME,
    input=OperationWordsIn,
    output=OperationWordsOut,
    ai=Hidden(reason="system"),
)
def operation_words_get(ctx: OperationContext, data: OperationWordsIn) -> dict:
    """How the screens say each datum an operation takes, in the person's language, whether it is dangerous, which numbers
    of its answer are amounts or days of the week and the business's currency its amounts are said in: the tab may not
    know the business yet when the first card comes."""
    currency = business_currency(ctx.scope)
    with translation.override(ctx.language):
        return {
            "risk": operation_words.risk_of(data.operation),
            "fields": operation_words.words_of(data.operation),
            "answer": operation_words.answered_marks(data.operation),
            "money": {"currency": currency, "decimals": currency_decimals(currency)},
        }


@operation(
    "base.operation.form",
    kind="query",
    permission=VIEW_HOME,
    input=OperationFormIn,
    output=OperationFormOut,
    ai=Hidden(reason="system"),
)
def operation_form_get(ctx: OperationContext, data: OperationFormIn) -> dict:
    """The form of an operation as a screen paints it, in the person's language. Each datum it takes, in the order of its
    model: its label, its control, whether it is required, its limits, its options, an example and its default."""
    with translation.override(ctx.language):
        return operation_form.form_of(data.operation)


@operation(
    "base.operation.name",
    kind="query",
    permission=VIEW_HOME,
    input=OperationNameIn,
    output=OperationNameOut,
    ai=Hidden(reason="system"),
)
def operation_name(ctx: OperationContext, data: OperationNameIn) -> dict:
    """The name of the record a datum of an operation names, read as the person by the read its schema marks, whether
    that read has a route or not, and with the data beside it the mark asks for; nothing else of the record."""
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
    ai=Hidden(reason="system"),
)
def operation_preview(ctx: OperationContext, data: OperationPreviewIn) -> dict:
    """What a dangerous write will do with ``input``, as its card says it before the person's yes: read as the person,
    with the write's permission, by the read its app declares; none when it declares none. One that cannot be read is
    refused with the read's own code and message, and nothing is confirmed blind."""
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
