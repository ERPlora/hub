"""When the task that picks up the readings left half-way has work: the lease of the oldest reading, or never."""

from django.db.models import Min
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.expense.models import BankStatement, Expense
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
    """The earliest lease of a document of an expense or a bank statement being read."""
    leases = [
        Expense.objects.filter(status=Expense.Status.READING).aggregate(at=Min("resume_at"))["at"],
        BankStatement.objects.filter(status=BankStatement.Status.READING).aggregate(at=Min("resume_at"))["at"],
    ]
    return {"at": min((at for at in leases if at is not None), default=None)}
