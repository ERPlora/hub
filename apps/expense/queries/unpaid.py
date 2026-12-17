"""What is still to pay and what is overdue: one rule for the Panel's «Pending payment» and its due dates, the bell
(EXPENSE-F19) and the list's statuses and figures (EXPENSE-F10). Still to pay: confirmed and not paid, of any date.
Overdue: still to pay once its due date has passed on the business's clock. Both are asked of the list, never kept: an
overdue expense stays confirmed until it is paid."""

from django.db.models import Q, QuerySet
from django.utils import timezone

from apps.expense.models import Expense
from base.business import business_zone

#: What the list's status filter takes for them, beside the statuses an expense keeps.
UNPAID = "unpaid"
OVERDUE = "overdue"


def to_pay() -> Q:
    """The expenses still to pay, to filter by."""
    return Q(status=Expense.Status.CONFIRMED, paid=False)


def overdue() -> Q:
    """The overdue expenses, to filter by."""
    return to_pay() & Q(due_date__lt=timezone.localdate(timezone=business_zone()))


def unpaid() -> QuerySet[Expense]:
    """The confirmed expenses still to pay, of any date: what the Panel's «Pending payment» adds up."""
    return Expense.objects.filter(to_pay())


def unpaid_due() -> QuerySet[Expense]:
    """The confirmed expenses still to pay that have a due date."""
    return unpaid().filter(due_date__isnull=False)


def status_filter(status: str) -> Q:
    """The expenses the list's status filter keeps: a status an expense keeps, or one it is read as."""
    read = {UNPAID: to_pay, OVERDUE: overdue}.get(status)
    return read() if read else Q(status=status)
