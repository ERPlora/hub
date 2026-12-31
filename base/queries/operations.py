"""The catalogue of operations, for the assistant that works from the browser."""

from django.utils import translation
from live.context import OperationContext
from live.errors import NotFound
from live.operations import Hidden, operation, registry

from base import operation_words, operations_told
from base.apps_on import active_apps
from base.assistant import card_reads
from base.permissions import VIEW_HOME
from base.schemas.operations import (
    OperationDescribeIn,
    OperationDescribeOut,
    OperationIndexIn,
    OperationIndexOut,
    OperationNameIn,
    OperationNameOut,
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
    """How the screens say each datum an operation takes, in the person's language, whether it is dangerous, and which
    numbers of its answer are amounts or days of the week."""
    with translation.override(ctx.language):
        return {
            "risk": operation_words.risk_of(data.operation),
            "fields": operation_words.words_of(data.operation),
            "answer": operation_words.answered_marks(data.operation),
        }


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
