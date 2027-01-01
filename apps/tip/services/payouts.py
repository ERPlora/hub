"""Paying a person of the team their tips (TIP-F12): never more than what is pending; in cash, out of the open drawer
as «Tips paid out», so the drawer still adds up."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.outbox import record_event

from apps.sale.queries.business import actor
from apps.staff.models import Member
from apps.tip import events
from apps.tip.models import Payout, Rule
from apps.tip.queries.payouts import pending_of
from apps.tip.schemas.pools import PayoutIn, PayoutOut
from apps.tip.services import drawer
from apps.tip.services.attempts import payout_before
from apps.tip.services.tips import MEMBER_NOT_FOUND
from base.attempts import attempt_of

OVER_PENDING = _("You cannot pay more than what is pending.")


def _row(payout: Payout, member: Member, left: int) -> dict:
    return {
        "id": payout.id,
        "member_id": member.id,
        "member_name": member.full_name,
        "amount": payout.amount,
        "way": payout.way,
        "session_id": payout.session_id,
        "pending": left,
        "created_at": payout.created_at,
        "created_by": payout.created_by,
    }


@operation(
    "tip.payout.add",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="tip.manage",
    input=PayoutIn,
    output=PayoutOut,
    expose_api=True,
    ai={
        "asks": {
            "en": ("pay Ana her tips from the till", "give Carlos 20 € of his tips by bank transfer"),
            "es": ("paga a Ana sus propinas de la caja", "dale a Carlos 20 € de sus propinas por transferencia"),
        },
        "description": "Pay a person of the team their tips, in cents: all that is pending unless an amount is said, "
        "never more. In cash it leaves the open drawer as tips paid out (refused with the drawer closed); another way "
        "(a bank transfer, the payroll) leaves the drawer alone. Read tip.payout.due of that person first.",
        "risk": "high",
        "preview": {"operation": "tip.payout.due", "fields": ["pending"]},
    },
)
def add_payout(ctx: OperationContext, data: PayoutIn) -> dict:
    """Pays a team member their pending tips, in cents: everything pending unless an amount is given, never more. In
    cash it leaves the open drawer; another way (a transfer, the payroll) leaves the drawer alone."""
    member = Member.objects.select_for_update().filter(pk=data.member_id).first()
    if member is None:
        raise Conflict(str(MEMBER_NOT_FOUND), code="tip.member_not_found")
    pending = pending_of(member.id)
    # Before looking at what is pending: this attempt may already have paid all of it.
    already = payout_before(data)
    if already is not None:
        return _row(already, member, pending)
    amount = pending if data.amount is None else data.amount
    if amount <= 0 or amount > pending:
        raise Conflict(str(OVER_PENDING), code="tip.payout_over_pending", fields={"amount": str(OVER_PENDING)})
    payout = Payout(
        member=member,
        amount=amount,
        way=data.way,
        without_rules=not Rule.objects.exists(),
        created_by=actor(ctx),
        **attempt_of(data),
    )
    if data.way == Payout.Way.CASH:
        payout.session_id = drawer.pay_out(ctx, amount, member.full_name)
    payout.save()
    record_event(
        ctx,
        events.PAYOUT_PAID,
        {"payout_id": str(payout.id), "member_id": str(member.id), "amount": amount, "way": payout.way},
    )
    return _row(payout, member, pending - amount)
