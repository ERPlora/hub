"""When the task that picks up the readings left half-way has work: the lease of the oldest reading, or never."""

from django.db.models import Min
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.expense.models import Expense
from apps.expense.queries.expenses import SYSTEM
from apps.expense.schemas import NothingIn
from base.schemas.scheduler import PendingOut


@operation(
    "expense.reading.next_resume",
    kind="query",
    permission=SYSTEM,
    input=NothingIn,
    output=PendingOut,
    ai=INTERNAL,
)
def next_resume(ctx: OperationContext, data: NothingIn) -> dict:
    return {"at": Expense.objects.filter(status=Expense.Status.READING).aggregate(at=Min("resume_at"))["at"]}
