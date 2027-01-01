"""A person decides an unconfirmed payment once they have looked it up in Redsys's portal: marked as paid, it is
charged by the very charge of Redsys's confirmation; marked as not paid, the check stays as it was. The payment's row
is locked, so it is decided once, also against a notice of the bank or another person at the same time."""

from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.outbox import record_event

from apps.redsys import events
from apps.redsys.apps import CHANGE_PAYMENT
from apps.redsys.models import Payment
from apps.redsys.queries.listing import found
from apps.redsys.schemas.listing import DecidedOut, PaymentRefIn
from apps.redsys.services.charges import authorised
from base.models.access import ACTOR_MAX_LENGTH
from base.queries.people import acting_name

DECIDED = _("This payment is already decided.")


def _undecided(ctx: OperationContext, data: PaymentRefIn) -> Payment:
    """The payment, its row locked and its decision noted as the caller's, if nobody has decided it yet."""
    payment = found(data.id, lock=True)
    if payment.status != Payment.Status.UNCONFIRMED:
        raise Conflict(str(DECIDED), code="redsys.payment_decided")
    payment.decided_by, payment.decided_at = acting_name(ctx)[:ACTOR_MAX_LENGTH], timezone.now()
    payment.save(update_fields=["decided_by", "decided_at"])
    return payment


@operation(
    "redsys.payment.mark_paid",
    kind="command",
    permission=CHANGE_PAYMENT,
    input=PaymentRefIn,
    output=DecidedOut,
    expose_api=True,
    ai={
        "description": "Settles an unconfirmed online payment as paid, by its id from redsys.payment.list, once its order "
        "shows authorised in Redsys's portal: it charges the table's check by the online payment method, as Redsys's "
        "confirmation does, with its fiscal document and its receipt. If the check can no longer be charged, the money "
        "is left to give back. A payment already confirmed or decided is refused.",
        "risk": "high",
        "preview": {"operation": "redsys.payment.get", "fields": ["title", "amount", "order_number"]},
        "asks": {
            "en": (
                "table 4's card payment shows authorised in Redsys: it is paid",
                "the customer says they paid on the phone and Redsys has it: charge their check",
            ),
            "es": (
                "el pago con tarjeta de la mesa 4 sale autorizado en Redsys: está pagado",
                "el cliente dice que ha pagado con el móvil y en Redsys está: cóbrale la cuenta",
            ),
        },
    },
)
def mark_paid(ctx: OperationContext, data: PaymentRefIn) -> dict:
    """Settles an unconfirmed online payment as paid, once its order shows authorised in Redsys's portal: it charges the
    table's check.

    It charges it by «Online payment», as Redsys's confirmation does, with its fiscal document and its receipt; if
    the check can no longer be charged, the money is left to give back. A payment already confirmed or decided is
    refused; redsys.payment.mark_not_paid is the opposite."""
    payment = _undecided(ctx, data)
    authorised(ctx, payment, [])
    return {"id": payment.id, "status": payment.status}


@operation(
    "redsys.payment.mark_not_paid",
    kind="command",
    permission=CHANGE_PAYMENT,
    input=PaymentRefIn,
    output=DecidedOut,
    expose_api=True,
    repeatable=True,
    ai={
        "description": "Settles an unconfirmed online payment as not paid, by its id from redsys.payment.list, when its "
        "order is not in Redsys's portal or shows declined there: the table's check stays as it was. It is not taken "
        "back: only Redsys's confirmation changes it after. A payment already confirmed or decided is refused.",
        "risk": "high",
        "preview": {"operation": "redsys.payment.get", "fields": ["title", "amount", "order_number"]},
        "asks": {
            "en": (
                "table 4's card payment was declined in Redsys: it is not paid",
                "that card payment from the table never went through",
            ),
            "es": (
                "el pago con tarjeta de la mesa 4 sale denegado en Redsys: no está pagado",
                "ese pago con tarjeta de la mesa no se llegó a hacer",
            ),
        },
    },
)
def mark_not_paid(ctx: OperationContext, data: PaymentRefIn) -> dict:
    """Settles an unconfirmed online payment as not paid, when its order is not in Redsys's portal or shows declined
    there: the table's check stays as it was.

    No person can take it back; only a later confirmation from Redsys changes it. A payment already confirmed or
    decided is refused; redsys.payment.mark_paid is the opposite."""
    payment = _undecided(ctx, data)
    payment.status = Payment.Status.NOT_PAID
    payment.save(update_fields=["status"])
    record_event(ctx, events.PAYMENT_DECLINED, {"id": str(payment.id), "order_id": str(payment.order_id)})
    return {"id": payment.id, "status": payment.status}
