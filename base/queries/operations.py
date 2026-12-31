"""The catalogue of operations, for the assistant that works from the browser."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from base import operations_told
from base.apps_on import active_apps
from base.permissions import VIEW_HOME
from base.schemas.operations import OperationDescribeIn, OperationDescribeOut, OperationIndexIn, OperationIndexOut

from .app_help import ready_apps


@operation(
    "base.operation.index",
    kind="query",
    permission=VIEW_HOME,
    input=OperationIndexIn,
    output=OperationIndexOut,
    ai=INTERNAL,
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
    ai=INTERNAL,
)
def operation_describe(ctx: OperationContext, data: OperationDescribeIn) -> dict:
    """What the operations of an app take and answer."""
    return operations_told.current().describe(data.app, data.operations)
