"""What is still to be collected and what is overdue (INVOICE-F16), one rule for the list's filter, its figures, what each
customer owes and the revenue's pending part. Still to be collected: issued and read as issued (not what erplora.com
already collected), not a rectifying invoice, and not a ticket replaced by a full invoice (what is owed is the invoice that
replaced it). Overdue: still to be collected once its due date has passed on the business's clock. Both are said of an
invoice and asked of the list, never kept: an overdue invoice stays issued until it is paid or rectified."""

from django.db.models import Case, Q, Value, When
from django.utils.translation import pgettext_lazy

from apps.invoice.models import RECTIFYING_TYPES, Invoice
from apps.invoice.queries.platform_reading import READ_STATUS, status_of, with_status
from apps.tax.queries.jurisdiction import business_today

#: What the list's status filter takes for them, beside the statuses an invoice keeps.
OVERDUE = "overdue"
PENDING = "pending"
#: Each status an invoice is shown in, the overdue one too.
SHOWN_STATUSES = (*Invoice.Status.choices, (OVERDUE, pgettext_lazy("invoice status", "Overdue")))


def is_overdue(invoice: Invoice, *, substituted: bool) -> bool:
    """Of one invoice: only one made by hand, or the full invoice that replaced a ticket, has a due date."""
    return (
        invoice.due_date is not None
        and invoice.status == Invoice.Status.ISSUED
        and not substituted
        and invoice.due_date < business_today()
    )


def shown_status(invoice: Invoice, *, substituted: bool) -> str:
    """Its status as the list, its files and the invoice itself say it: overdue when it is, else the one it is read as."""
    return OVERDUE if is_overdue(invoice, substituted=substituted) else status_of(invoice)


def pending() -> Q:
    """The invoices still to be collected, to filter by."""
    return with_status(Invoice.Status.ISSUED) & Q(substitutions__isnull=True) & ~Q(invoice_type__in=RECTIFYING_TYPES)


def overdue() -> Q:
    """The overdue invoices, to filter by."""
    return pending() & Q(due_date__lt=business_today())


def shown_status_order() -> Case:
    """``shown_status`` in the database, to sort by."""
    return Case(When(overdue(), then=Value(OVERDUE)), default=READ_STATUS)


def status_filter(status: str) -> Q:
    """The invoices the list's status filter keeps: a status an invoice keeps, or one it is read as."""
    read = {OVERDUE: overdue, PENDING: pending}.get(status)
    return read() if read else with_status(status)
