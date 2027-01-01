"""Where some expenses are in their reading, whatever the list shows: the Expenses list follows the files it just
uploaded with it, to take each out of its «Reading N of M» once it is read or discarded, in any period or filter."""

from live.context import OperationContext
from live.operations import operation

from apps.expense.models import Expense
from apps.expense.queries.expenses import VIEW
from apps.expense.schemas.statuses import ExpenseStatusesIn, ExpenseStatusesOut


@operation(
    "expense.expense.statuses",
    kind="query",
    permission=VIEW,
    input=ExpenseStatusesIn,
    output=ExpenseStatusesOut,
)
def expense_statuses(ctx: OperationContext, data: ExpenseStatusesIn) -> dict:
    """How far the reading of some expenses has got, by their ids: `reading`, `to_review` or `confirmed`, and none for one
    that no longer exists."""
    found = dict(Expense.objects.filter(pk__in=data.ids).values_list("pk", "status"))
    return {"rows": [{"id": each, "status": found.get(each)} for each in data.ids]}
