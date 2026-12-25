"""Events of the invoice app (``invoice.<entity>.<fact>``) and its reactions to the Sales app's events.

services.py records them in the outbox, in the command's transaction; live.py names the ones that re-run
each live query. Each event carries only what the WORKBOOK's «Lo que avisa» lists. VeriFactu (which
requires invoice) registers every ``invoice.invoice.issued``.

Reactions: a charged sale is invoiced, a refund and a void are rectified, the quotes and invoices of a card merged into
another move to the card that stays and the emails of an erased customer's invoices lose their address, each through an operation of this app run as the system, in its own transaction. The worker's outbox relay hands each delivered event to ``react``; the operations
are idempotent (one invoice per sale, one rectification per refund and per void), and a refund or a void that comes
before its sale's invoice is refused so that the relay retries it (``invoice.sale_not_invoiced``).
"""

from typing import Any

from live.context import Scope, system_context
from live.operations import get

INVOICE_ISSUED = "invoice.invoice.issued"
INVOICE_RECTIFIED = "invoice.invoice.rectified"
INVOICE_PAID = "invoice.invoice.paid"
SERIES_CREATED = "invoice.series.created"
SERIES_UPDATED = "invoice.series.updated"
ISSUER_UPDATED = "invoice.issuer.updated"
EMAIL_REQUESTED = "invoice.email.requested"
EMAIL_SENT = "invoice.email.sent"
EMAIL_FAILED = "invoice.email.failed"
QUOTE_CREATED = "invoice.quote.created"
QUOTE_UPDATED = "invoice.quote.updated"
QUOTE_SENT = "invoice.quote.sent"
QUOTE_ACCEPTED = "invoice.quote.accepted"
QUOTE_REJECTED = "invoice.quote.rejected"
QUOTE_INVOICED = "invoice.quote.invoiced"
QUOTE_EMAIL_REQUESTED = "invoice.quote_email.requested"
QUOTE_EMAIL_SENT = "invoice.quote_email.sent"
QUOTE_EMAIL_FAILED = "invoice.quote_email.failed"
QUOTE_NUMBERING_UPDATED = "invoice.quote_numbering.updated"
TEMPLATE_SAVED = "invoice.template.saved"
TEMPLATE_DELETED = "invoice.template.deleted"

ALL = [
    INVOICE_ISSUED,
    INVOICE_RECTIFIED,
    INVOICE_PAID,
    SERIES_CREATED,
    SERIES_UPDATED,
    ISSUER_UPDATED,
    EMAIL_REQUESTED,
    EMAIL_SENT,
    EMAIL_FAILED,
    QUOTE_CREATED,
    QUOTE_UPDATED,
    QUOTE_SENT,
    QUOTE_ACCEPTED,
    QUOTE_REJECTED,
    QUOTE_INVOICED,
    QUOTE_EMAIL_REQUESTED,
    QUOTE_EMAIL_SENT,
    QUOTE_EMAIL_FAILED,
    QUOTE_NUMBERING_UPDATED,
    TEMPLATE_SAVED,
    TEMPLATE_DELETED,
]

#: The amounts its events bring (an issued invoice's total, what a rectification leaves to rectify), in cents of
#: the business's currency: an automation says them as money in what a person reads.
AMOUNTS = frozenset({"total", "remaining"})
#: Every event that changes what a document says (lists, detail, the sale's document).
INVOICE_EVENTS = [INVOICE_ISSUED, INVOICE_RECTIFIED, INVOICE_PAID]
#: Every event that changes the emails of an invoice.
EMAIL_EVENTS = [EMAIL_REQUESTED, EMAIL_SENT, EMAIL_FAILED]
#: Every event that changes the emails of a quote.
QUOTE_EMAIL_EVENTS = [QUOTE_EMAIL_REQUESTED, QUOTE_EMAIL_SENT, QUOTE_EMAIL_FAILED]
#: Every event that changes what a quote says.
QUOTE_EVENTS = [QUOTE_CREATED, QUOTE_UPDATED, QUOTE_ACCEPTED, QUOTE_REJECTED, QUOTE_INVOICED, QUOTE_SENT]
#: Every event that changes a document template.
TEMPLATE_EVENTS = [TEMPLATE_SAVED, TEMPLATE_DELETED]
#: Every event that changes a series or its counter.
SERIES_EVENTS = [SERIES_CREATED, SERIES_UPDATED, INVOICE_ISSUED]

# The Sales app's events (its WORKBOOK fixes their payload).
SALE_COMPLETED = "sale.sale.completed"
SALE_REFUNDED = "sale.sale.refunded"
SALE_VOIDED = "sale.sale.voided"
# The Customers app's, when a card is merged into another and when its personal data is erased.
CUSTOMER_MERGED = "customer.customer.merged"
CUSTOMER_ERASED = "customer.customer.erased"

#: Event of another app → the operation of this app that reacts to it.
REACTIONS = {
    SALE_COMPLETED: "invoice.invoice.create_from_sale",
    SALE_REFUNDED: "invoice.invoice.rectify_from_refund",
    SALE_VOIDED: "invoice.invoice.rectify_from_void",
    CUSTOMER_MERGED: "invoice.customer.reassign",
    CUSTOMER_ERASED: "invoice.email.forget_customer",
}


def choices() -> dict:
    """The data of its events that only take the values of a list, by event, with the words of each (FLOW-F10)."""
    from .models import Invoice, InvoiceType, Issuer  # the models are not loaded yet when this module is

    return {
        INVOICE_ISSUED: {"invoice_type": InvoiceType, "source_type": Invoice.Source, "source.type": Invoice.Source},
        INVOICE_RECTIFIED: {"status": Invoice.Status},
        ISSUER_UPDATED: {"source": Issuer.Source},
    }


def react(scope: Scope, name: str, payload: dict[str, Any]):
    """Run this app's reaction to the event ``name`` of ``scope`` as the system; ``None`` if it has none."""
    operation_name = REACTIONS.get(name)
    if operation_name is None:
        return None
    reaction = get(operation_name)
    return reaction(system_context(scope), reaction.input.model_validate(payload))
