"""Charging in Sales what a customer paid online, as any check is charged: the sale with its fiscal document, its
receipt and what the kitchen had not got yet, with «Online payment». Whatever Sales refuses leaves the money to give
back, in the same transaction, and asked of Redsys once it committed."""

import logging
from dataclasses import replace

from live.context import OperationContext
from live.errors import OperationError
from live.outbox import record_event

from apps.redsys import events
from apps.redsys.models import Environment, Payment, Refund
from apps.redsys.queries.payments import SALE_READS
from apps.redsys.queries.settings import on_production
from apps.redsys.services.refund_sending import owed
from apps.sale.queries.payment_methods import TAKE_ONLINE_PAYMENT
from base.operations import call

logger = logging.getLogger(__name__)

#: What the charge does, added to its own calls alone: Redsys declares none of them, or the owner and the administrator
#: would hold them. Without issuing, the document of every payment would wait. The charge values the check as its page
#: reads it.
CHARGE_PERMISSIONS = SALE_READS | frozenset(
    {
        TAKE_ONLINE_PAYMENT,
        "sale.take_payment",
        # A line a voucher pays spends its session with the sale.
        "service.redeem_package",
        "invoice.add_invoice",
        # The document's VeriFactu record is sealed by its own issue, and its QR goes on the receipt.
        "verifactu.add_record",
        "verifactu.view_record",
        "printing.print",
        "kitchen.add_ticket",
        # The kitchen's send fires the check's pending round in Sales.
        "sale.add_sale",
    }
)


def authorised(ctx: OperationContext, payment: Payment, answered: list[str]) -> None:
    """``payment`` authorised by the bank, with its fields ``answered`` saved: charged, or a test payment where money is
    real, which charges nothing because Redsys's test cards are public."""
    if payment.environment == Environment.TEST and on_production():
        payment.status = Payment.Status.TEST
        payment.save(update_fields=[*answered, "status"])
        tested = {"id": str(payment.id), "order_id": str(payment.order_id), "amount": payment.amount}
        record_event(ctx, events.PAYMENT_TESTED, tested)
        return
    if answered:
        payment.save(update_fields=answered)
    charge(ctx, payment)


def charge(ctx: OperationContext, payment: Payment) -> None:
    """Charges the lines ``payment`` paid, once (its id is the attempt's key), or leaves it to give back."""
    charger = replace(ctx, permissions=ctx.permissions | CHARGE_PERMISSIONS)
    try:
        method = call(charger, "sale.payment_method.ensure_online", {}).id
        sale = call(charger, "sale.sale.complete", _charge_of(payment, method))
    except OperationError as refusal:
        logger.warning("Sales did not charge online payment %s (%s: %s): it is to give back", payment.id, refusal.code, refusal)
        _give_back(ctx, payment)
        return
    payment.status, payment.sale_id = Payment.Status.PAID, sale.id
    payment.receipt_pending = not (sale.printed and sale.printed.queued)
    payment.save(update_fields=["status", "sale_id", "receipt_pending"])
    paid = {"id": str(payment.id), "sale_id": str(sale.id), "order_id": str(payment.order_id), "amount": payment.amount}
    record_event(ctx, events.PAYMENT_PAID, paid)


def _charge_of(payment: Payment, method) -> dict:
    """The lines the customer had before them, as a ticket paid in full by «Online payment», with the order and the
    authorisation that find it in Redsys's portal."""
    return {
        "idempotency_key": str(payment.id),
        "order_id": str(payment.order_id),
        "line_ids": [line["id"] for line in payment.lines],
        "document_type": "ticket",
        "payments": [
            {
                "method_id": str(method),
                "amount": payment.amount,
                "reference": f"{payment.order_number} {payment.authorization_code}".strip(),
            }
        ],
    }


def _give_back(ctx: OperationContext, payment: Payment) -> None:
    owed(ctx, payment, payment.amount, Refund.Reason.REJECTED)
