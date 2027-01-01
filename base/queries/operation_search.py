"""The search of the operations that do what a person asks (``base.operation.find``)."""

from live.context import OperationContext
from live.operations import Hidden, operation

from base import operations_search, operations_search_index, operations_told
from base.permissions import VIEW_HOME
from base.schemas.operation_search import OperationFindIn, OperationFindOut
from base.usable_operations import usable_by


@operation(
    "base.operation.find",
    kind="query",
    permission=VIEW_HOME,
    input=OperationFindIn,
    output=OperationFindOut,
    ai=Hidden(reason="system"),
)
def operation_find(ctx: OperationContext, data: OperationFindIn) -> dict:
    """Finds the operations that do what someone asks, by the words that say it, and the tasks of the manual they are used
    in. Use it when it is not known which operation does something; to read those of an app already known, use
    ``base.operation.describe``. Only the apps that are on and what the caller's role lets them do, alone or with a
    manager's approval; never what is never done from the chat, which the person does on its screen."""
    index = operations_search_index.current()
    return operations_search.find(operations_told.current(), index, data.english, data.spanish, usable_by(ctx))
