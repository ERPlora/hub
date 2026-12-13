"""What a tip moves in the drawer (CASH_REGISTER-F18): Cash register's open session, asked by name, takes it as Tips'
own line, in its payment method. A closed session is never touched: what changes later goes into the open one."""

import logging
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict

from apps.sale.models.payment_methods import PaymentMethod
from apps.tip.models import Tip
from base.operations import call

CASH_REGISTER_CLOSED = _("The drawer is closed: open a cash register session to record a tip in cash.")
PAY_OUT_CLOSED = _("The cash register is closed: open a cash session to pay in cash.")

#: Cash register's answer to «is the drawer on, and which session is open?» (CASH_REGISTER-F04).
CURRENT = "cash_register.session.current"
MOVEMENT_ADD = "cash_register.movement.add"
#: The name the drawer shows Tips' lines under (Tips in cash, Tips by card, Tips paid out).
APP = "tip"
#: Cash register's refusal of a cash-out that would leave the drawer below zero.
BELOW_ZERO = "cash_register.negative_balance_not_allowed"

logger = logging.getLogger(__name__)


def move(ctx: OperationContext, tip: Tip, kind: str, amount: int, *, strict: bool = False) -> UUID | None:
    """Records ``amount`` of ``tip`` coming ``in`` or going ``out`` in the open session and gives its id; ``None``
    with no session open. ``strict``: with the drawer on and closed, a tip in cash is refused (409
    ``tip.cash_register_closed``) instead of being kept out of every drawer."""
    current = call(ctx, CURRENT, {})
    if current.session is None:
        if strict and current.required and tip.method_type == PaymentMethod.Type.CASH:
            raise Conflict(str(CASH_REGISTER_CLOSED), code="tip.cash_register_closed")
        return None
    concept = tip.sale.number if tip.sale else ""
    line = {"type": kind, "amount": amount, "method_type": tip.method_type, "description": concept}
    _line(ctx, current.session.id, line)
    return current.session.id


def pay_out(ctx: OperationContext, amount: int, concept: str) -> UUID:
    """Takes ``amount`` of tips paid to a person out of the open session in cash, as «Tips paid out», and gives its id;
    409 ``tip.cash_register_closed`` with no session open, about the payout's ``way``. Cash register's refusals reach the caller as they are."""
    current = call(ctx, CURRENT, {})
    if current.session is None:
        raise Conflict(str(PAY_OUT_CLOSED), code="tip.cash_register_closed", fields={"way": str(PAY_OUT_CLOSED)})
    line = {"type": "out", "amount": amount, "method_type": PaymentMethod.Type.CASH, "description": concept}
    _line(ctx, current.session.id, line)
    return current.session.id


def _line(ctx: OperationContext, session_id: UUID, line: dict) -> None:
    """Records ``line`` (its type, amount, payment method type and concept) in the session, as Tips' own."""
    call(ctx, MOVEMENT_ADD, {"session_id": str(session_id), **line, "app": APP})


def move_with_its_sale(ctx: OperationContext, tip: Tip) -> None:
    """Takes ``tip`` out of the open drawer as it goes back to the customer with its voided or refunded sale. The money
    has already left with the sale, so a drawer that refuses to go below zero cannot stop it: the tip is voided all the
    same and leaves no line of its own."""
    try:
        move(ctx, tip, "out", tip.amount)
    except Conflict as refused:
        if refused.code != BELOW_ZERO:
            raise
        logger.info("tip %s voided with its sale without a drawer line: the drawer would go below zero", tip.id)
