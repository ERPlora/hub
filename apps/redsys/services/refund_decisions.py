"""What a person does with a refund Redsys has not made, one refund at a time, as Redsys's portal lists them: a payment
may have more than one, and only some may be made there. «Retry» asks Redsys for it again, once; «Mark as returned»
records it as done, with who and when, and asks nothing. Its payment's row is locked first, so two people at once settle
it once."""

from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.outbox import record_event

from apps.redsys import events
from apps.redsys.apps import CHANGE_PAYMENT
from apps.redsys.models import Payment, Refund
from apps.redsys.queries.refunds import not_found, unsettled
from apps.redsys.schemas.refunds import SettledOut, SettleIn
from apps.redsys.services.refund_sending import ask_after_commit, said, settle
from base.models.access import ACTOR_MAX_LENGTH
from base.queries.people import acting_name

ALREADY_SETTLED = _("This refund is already settled.")


def _to_settle(data: SettleIn) -> tuple[Payment, Refund]:
    """The refund's payment, locked, and the refund if it is left to settle; refused when it is not."""
    payment = Payment.objects.select_for_update(of=("self",)).filter(refunds__pk=data.id).first()
    if payment is None:
        raise not_found()
    refund = unsettled(payment.refunds.filter(pk=data.id)).first()
    if refund is None:
        raise Conflict(str(ALREADY_SETTLED), code="redsys.refund_settled")
    return payment, refund


@operation(
    "redsys.refund.retry",
    kind="command",
    permission=CHANGE_PAYMENT,
    input=SettleIn,
    output=SettledOut,
    expose_api=True,
    ai={
        "description": "Asks Redsys again, once, for one refund of an online payment that Redsys refused or did not "
        "answer, by its id from the refunds of redsys.payment.get. When Redsys did not answer, the first request may "
        "have reached it: say so before asking for the yes, as the money goes back twice if it is already made; the "
        "person checks Redsys's portal first. A refund made or on its way is refused.",
        "risk": "high",
        "preview": {"operation": "redsys.refund.get", "fields": ["amount", "title", "order_number", "response_code"]},
        "asks": {
            "en": (
                "ask Redsys again for the refund of table 4 that did not go through",
                "the refund to the customer failed: try it again",
            ),
            "es": (
                "vuelve a pedir a Redsys la devolución de la mesa 4 que no salió",
                "la devolución al cliente falló: inténtala otra vez",
            ),
        },
    },
)
def retry(ctx: OperationContext, data: SettleIn) -> dict:
    """Asks Redsys again, once, for one refund of an online payment that Redsys refused or did not answer, or that
    stayed on its way for longer than two minutes.

    When Redsys did not answer, the first request may have reached it, and the money would go back twice: Redsys's
    portal shows whether it was made. A refund made or asked for less than two minutes ago is refused;
    redsys.refund.mark_done settles one already made in the portal."""
    payment, refund = _to_settle(data)
    refund.status, refund.sent_at = Refund.Status.PENDING, timezone.now()
    refund.save(update_fields=["status", "sent_at"])
    ask_after_commit(ctx, refund)
    return {"id": payment.id, "status": payment.status}


@operation(
    "redsys.refund.mark_done",
    kind="command",
    permission=CHANGE_PAYMENT,
    input=SettleIn,
    output=SettledOut,
    expose_api=True,
    repeatable=True,
    ai={
        "description": "Settles as returned one refund of an online payment that Redsys did not make here but that is "
        "already made in Redsys's portal, by its id from the refunds of redsys.payment.get: nothing is asked of "
        "Redsys, and who settled it and when is kept. A refund already settled is refused.",
        "risk": "high",
        "preview": {"operation": "redsys.refund.get", "fields": ["amount", "title", "order_number"]},
        "asks": {
            "en": (
                "the refund of table 4 is already done in the Redsys portal",
                "I gave that money back myself from the Redsys portal",
            ),
            "es": (
                "la devolución de la mesa 4 ya está hecha en el portal de Redsys",
                "ese dinero ya lo he devuelto yo desde el portal de Redsys",
            ),
        },
    },
)
def mark_done(ctx: OperationContext, data: SettleIn) -> dict:
    """Settles as returned one refund of an online payment that Redsys did not make here but that is already made in
    Redsys's portal: nothing is asked of Redsys.

    Who settled it and when is kept, and once none is left its payment shows as refunded or partly refunded. A refund
    already settled, or asked for less than two minutes ago, is refused."""
    payment, refund = _to_settle(data)
    refund.status, refund.resolved_at = Refund.Status.DONE, timezone.now()
    refund.resolved_by = acting_name(ctx)[:ACTOR_MAX_LENGTH]
    refund.save(update_fields=["status", "resolved_by", "resolved_at"])
    record_event(ctx, events.REFUND_DONE, said(refund))
    settle(payment)
    return {"id": payment.id, "status": payment.status}
