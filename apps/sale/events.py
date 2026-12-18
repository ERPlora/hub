"""Events of the sale app (``sale.<entity>.<fact>``) and its reactions to Customers' merge and to the
documents Invoicing issues.

The services package records them in the outbox, in the command's transaction; live.py names the ones that re-run
each live query. ``sale.sale.completed`` and ``sale.sale.voided`` carry what Inventory
(``inventory.stock.apply_sale`` / ``restore_sale``) and Customers (``customer.purchase.record`` /
``void``) read from them (WORKBOOK «Lo que avisa»).

Reactions: two customer cards merged move the absorbed card's sales to the one that stays; a card whose personal data
was erased leaves no address in the log of its receipts' emails; a document
Invoicing issued later than the charge (no issuer yet at the till, INVOICE-F06) gives the sale its
number. Each through an operation of this app run as the system, in its own transaction. The worker's outbox relay hands
each delivered event to ``react``; the operation is idempotent.
"""

from typing import Any

from live.assistant.fields import model_fields
from live.context import Scope, system_context
from live.operations import get

SALE_COMPLETED = "sale.sale.completed"
SALE_CREATED_FROM_APPOINTMENT = "sale.sale.created_from_appointment"
SALE_VOIDED = "sale.sale.voided"
SALE_REFUNDED = "sale.sale.refunded"
SALE_REASSIGNED = "sale.sale.reassigned"
SALE_INVOICED = "sale.sale.invoiced"
SALE_VOUCHER_LINE_CHANGED = "sale.sale.voucher_line_changed"
VOUCHER_SESSION_RECORDED = "sale.voucher_session.recorded"
ORDER_OPENED = "sale.order.opened"
ORDER_CHANGED = "sale.order.changed"
ORDER_FIRED = "sale.order.fired"
ORDER_COMPLETED = "sale.order.completed"
ORDER_VOIDED = "sale.order.voided"
ORDER_MERGED = "sale.order.merged"
ORDER_RELABELED = "sale.order.relabeled"
ORDER_LINE_REMOVED = "sale.order.line_removed"
ORDER_LINE_VOIDED = "sale.order.line_voided"
PAYMENT_METHOD_CREATED = "sale.payment_method.created"
SETTINGS_UPDATED = "sale.settings.updated"
DEPARTMENT_CREATED = "sale.department.created"
DEPARTMENT_UPDATED = "sale.department.updated"
DEPARTMENT_DELETED = "sale.department.deleted"
QUICK_NOTE_CREATED = "sale.quick_note.created"
QUICK_NOTE_UPDATED = "sale.quick_note.updated"
QUICK_NOTE_DELETED = "sale.quick_note.deleted"
RECEIPT_EMAIL_REQUESTED = "sale.email.requested"
RECEIPT_EMAIL_SENT = "sale.email.sent"
RECEIPT_EMAIL_FAILED = "sale.email.failed"

ALL = [
    SALE_COMPLETED,
    SALE_CREATED_FROM_APPOINTMENT,
    SALE_VOIDED,
    SALE_REFUNDED,
    SALE_REASSIGNED,
    SALE_INVOICED,
    SALE_VOUCHER_LINE_CHANGED,
    VOUCHER_SESSION_RECORDED,
    ORDER_OPENED,
    ORDER_CHANGED,
    ORDER_FIRED,
    ORDER_COMPLETED,
    ORDER_VOIDED,
    ORDER_MERGED,
    ORDER_RELABELED,
    ORDER_LINE_REMOVED,
    ORDER_LINE_VOIDED,
    PAYMENT_METHOD_CREATED,
    SETTINGS_UPDATED,
    DEPARTMENT_CREATED,
    DEPARTMENT_UPDATED,
    DEPARTMENT_DELETED,
    QUICK_NOTE_CREATED,
    QUICK_NOTE_UPDATED,
    QUICK_NOTE_DELETED,
    RECEIPT_EMAIL_REQUESTED,
    RECEIPT_EMAIL_SENT,
    RECEIPT_EMAIL_FAILED,
]

#: The amounts its events bring (a charge's figures, a void's or a refund's total), in cents of the sale's currency:
#: an automation says them as money in what a person reads.
AMOUNTS = frozenset({"total", "subtotal", "tax_amount", "discount_amount", "gift_total"})

#: The events that change what a sale says (lists, figures, documents).
SALE_EVENTS = [SALE_COMPLETED, SALE_VOIDED, SALE_REFUNDED, SALE_REASSIGNED, SALE_INVOICED]
#: The events that move the sales figures (what was sold, how many tickets): a charge, a void, a refund.
FIGURE_EVENTS = [SALE_COMPLETED, SALE_VOIDED, SALE_REFUNDED]
#: The events that change what an open check says.
ORDER_EVENTS = [
    ORDER_OPENED,
    ORDER_CHANGED,
    ORDER_FIRED,
    ORDER_COMPLETED,
    ORDER_VOIDED,
    ORDER_MERGED,
    ORDER_LINE_REMOVED,
    ORDER_LINE_VOIDED,
    SALE_COMPLETED,
]

#: The events of the emails of a receipt: asked for, and how each ended.
RECEIPT_EMAIL_EVENTS = [RECEIPT_EMAIL_REQUESTED, RECEIPT_EMAIL_SENT, RECEIPT_EMAIL_FAILED]

# Customers' event (its WORKBOOK fixes the payload: ``{"id": survivor, "absorbed_id": absorbed}``).
CUSTOMER_MERGED = "customer.customer.merged"
# Customers' events of a card whose email may change what the receipt's window proposes (``{"id": card}``), one of
# them a card whose personal data was erased (GDPR).
CUSTOMER_UPDATED = "customer.customer.updated"
CUSTOMER_DELETED = "customer.customer.deleted"
CUSTOMER_RESTORED = "customer.customer.restored"
CUSTOMER_ERASED = "customer.customer.erased"
#: What changes the email the receipt's window proposes.
CUSTOMER_CARD_EVENTS = [CUSTOMER_UPDATED, CUSTOMER_MERGED, CUSTOMER_DELETED, CUSTOMER_ERASED, CUSTOMER_RESTORED]
# Invoicing's event (its WORKBOOK fixes the payload: ``invoice_id``, ``number``, ``invoice_type``,
# ``source_type``, ``sale_id``…): a document issued later than the charge (INVOICE-F06).
INVOICE_ISSUED = "invoice.invoice.issued"
# Invoicing's event, by name: it is no ``requires`` of Sales. The papers name its issuer (SALE-F21, SALE-F29).
ISSUER_UPDATED = "invoice.issuer.updated"

#: Event of another app → the operation of this app that reacts to it.
REACTIONS = {
    CUSTOMER_MERGED: "sale.customer.reassign",
    CUSTOMER_ERASED: "sale.email.forget_customer",
    INVOICE_ISSUED: "sale.sale.record_invoice",
}


def choices() -> dict:
    """The data of its events that only take the values of a list, by event, with the words of each (FLOW-F10)."""
    from .models.payment_methods import PaymentMethod  # the models are not loaded yet when this module is
    from .models.sales import ForeignIdType
    from .models.settings import Settings
    from .queries.payment_methods import method_names

    document = {"document_type": Settings.DocumentType}
    # The kitchen's words, as ``sale.order.fire`` takes them: only its models' metadata is read.
    [channel], [priority] = model_fields("kitchen", "ticket", "order_type"), model_fields("kitchen", "ticket", "priority")
    return {
        SALE_COMPLETED: {**document, "customer_id_type": ForeignIdType, "payment_method_name": method_names},
        SALE_VOIDED: document,
        SALE_REFUNDED: document,
        ORDER_FIRED: {"channel": channel.flatchoices, "priority": priority.flatchoices},
        PAYMENT_METHOD_CREATED: {"type": PaymentMethod.Type},
    }


def react(scope: Scope, name: str, payload: dict[str, Any]):
    """Run this app's reaction to the event ``name`` of ``scope`` as the system; ``None`` if it has none."""
    operation_name = REACTIONS.get(name)
    if operation_name is None:
        return None
    reaction = get(operation_name)
    return reaction(system_context(scope), reaction.input.model_validate(payload))
