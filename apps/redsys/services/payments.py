"""Starting a payment from a table's page: the attempt, with an order number that never repeats, and the signed form
its customer's browser posts to Redsys. The check is neither locked nor charged here: each tap is a new attempt, and
what the customer paid is charged when Redsys confirms it."""

import logging

from django.db.models import F
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import INTERNAL, operation
from live.outbox import record_event

from apps.redsys import events, redirect, signing_key
from apps.redsys.apps import PAY
from apps.redsys.models import ORDER_NUMBER_LENGTH, TITLE_LENGTH, OrderCounter, Payment, Settings
from apps.redsys.queries.payments import assessed
from apps.redsys.queries.settings import current_settings
from apps.redsys.schemas.payments import CheckLineOut, StartIn, StartOut
from base.business import business_zone
from base.qr import public_url
from base.services.single_row import locked_single_row

logger = logging.getLogger(__name__)

PAY_WITH_STAFF = _("This check is paid with the staff.")
CHECK_PAID = _("This check is already paid.")
CHECK_CHANGED = _("The check has changed. Review it and pay again.")
#: What the customer is told, by why their check is not offered.
REFUSALS = {
    "off": ("redsys.pay_with_staff", PAY_WITH_STAFF),
    "currency": ("redsys.pay_with_staff", PAY_WITH_STAFF),
    "customer_required": ("redsys.pay_with_staff", PAY_WITH_STAFF),
    "paid": ("redsys.check_paid", CHECK_PAID),
    "closed": ("redsys.check_changed", CHECK_CHANGED),
}


def _order_number() -> str:
    """The year and month on the business's clock and the counter's next number, raised with ``UPDATE … RETURNING``
    on its locked row: Redsys refuses a number it has seen, also one of a shop on the same terminal that counts from
    1."""
    counter = locked_single_row(OrderCounter)
    counter.last = F("last") + 1
    counter.save(update_fields=["last"])
    month = f"{timezone.localtime(timezone.now(), business_zone()):%y%m}"
    return f"{month}{counter.last:0{ORDER_NUMBER_LENGTH - len(month)}d}"


def _attempt(check: dict, settings: Settings) -> Payment:
    lines = [CheckLineOut.model_validate(line).model_dump(mode="json") for line in check["lines"]]
    return Payment.objects.create(
        order_id=check["order_id"],
        title=check["title"][:TITLE_LENGTH],
        lines=lines,
        amount=check["total"],
        order_number=_order_number(),
        environment=settings.environment,
        merchant_code=settings.merchant_code,
        terminal=settings.terminal,
    )


@operation(
    "redsys.payment.start",
    kind="command",
    permission=PAY,
    input=StartIn,
    output=StartOut,
    ai=INTERNAL,
)
def start(ctx: OperationContext, data: StartIn) -> dict:
    check = assessed(ctx, data.order_id)
    if check["reason"] is not None:
        code, message = REFUSALS[check["reason"]]
        raise Conflict(str(message), code=code)
    if check["version"] != data.version:
        raise Conflict(str(CHECK_CHANGED), code="redsys.check_changed")
    settings = current_settings()
    payment = _attempt(check, settings)
    # Joined as text: ``urljoin`` would read a path like ``/http://…`` as another address.
    back = public_url(ctx.scope.key, ctx.request).rstrip("/") + data.return_path
    key = signing_key.of(settings)
    try:
        url, fields = redirect.signed_form(
            payment, key, notice=redirect.notice_url(ctx.scope.key), back=back, language=ctx.language
        )
    except redirect.Unsigned:
        logger.warning("Redsys's library does not take the terminal details of business %s", ctx.scope.key)
        raise Conflict(str(PAY_WITH_STAFF), code="redsys.pay_with_staff") from None
    started = {"id": str(payment.id), "order_id": str(payment.order_id), "amount": payment.amount}
    record_event(ctx, events.PAYMENT_STARTED, started)
    return {"id": payment.id, "url": url, "fields": fields}
