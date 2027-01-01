"""What the expenses of the Expenses list add up to (EXPENSE-F10), for its search and filters: the figures over the list,
each the rows the list keeps under its status, so pressing a figure shows what it adds up."""

from django.db.models import Count, Sum
from django.db.models.functions import Coalesce
from live.context import OperationContext
from live.operations import operation

from apps.expense.models import Expense
from apps.expense.queries.expenses import VIEW, listed
from apps.expense.queries.unpaid import OVERDUE, UNPAID, status_filter
from apps.expense.schemas import ExpenseFiltersIn
from apps.expense.schemas.list_totals import ExpenseTotalsOut

#: Each figure, and the status of the list it adds up.
FIGURES = {"spent": Expense.Status.CONFIRMED, "unpaid": UNPAID, "overdue": OVERDUE}


@operation(
    "expense.expense.totals",
    kind="query",
    permission=VIEW,
    input=ExpenseFiltersIn,
    output=ExpenseTotalsOut,
)
def list_totals(ctx: OperationContext, params: ExpenseFiltersIn) -> dict:
    """What the expenses of a search add up to, in cents: the confirmed ones, those of them still to pay and those overdue,
    and how many each is; searched and filtered as the list of expenses."""
    sums = {}
    for figure, status in FIGURES.items():
        kept = status_filter(status)
        sums[f"{figure}_amount"] = Coalesce(Sum("total", filter=kept), 0)
        sums[f"{figure}_count"] = Count("id", filter=kept)
    return listed(params).aggregate(**sums)
