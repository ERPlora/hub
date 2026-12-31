"""The catalogue of operations, for the assistant that works from the browser."""

from django.utils import translation
from live.context import OperationContext
from live.operations import Hidden, operation

from base import operation_words, operations_told, role_reach
from base.apps_on import active_apps
from base.permissions import VIEW_HOME
from base.schemas.operations import (
    OperationDescribeIn,
    OperationDescribeOut,
    OperationIndexIn,
    OperationIndexOut,
    OperationReachIn,
    OperationReachOut,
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
    """How the screens say each datum an operation takes, in the person's language, and whether it is dangerous."""
    with translation.override(ctx.language):
        return {"risk": operation_words.risk_of(data.operation), "fields": operation_words.words_of(data.operation)}


@operation(
    "base.operation.reach",
    kind="query",
    permission=VIEW_HOME,
    input=OperationReachIn,
    output=OperationReachOut,
    ai=Hidden(reason="system"),
)
def operation_reach(ctx: OperationContext, data: OperationReachIn) -> dict:
    """Whom the assistant serves and the writes of the apps on that their role does not let them run, by who can."""
    return role_reach.reach(ctx)
