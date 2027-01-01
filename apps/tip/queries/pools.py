"""An approved day of the split (TIP-F11): its fixed shares, and whether a day is approved, which stops its tips and
declarations from changing."""

import datetime as dt

from django.db.models import Prefetch
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation

from apps.sale.queries.people import person_names
from apps.tip.models import Pool, PoolShare
from apps.tip.queries.payouts import day_paid
from apps.tip.schemas.pools import PoolDayIn, PoolOut

#: Recording a tip or a declaration on an approved day.
TO_ADD = _("That day is already distributed: reopen it to add tips.")
#: Adjusting or voiding a tip of an approved day.
TO_CHANGE = _("That day is already distributed: reopen it to change its tips.")
#: A day that is neither approved nor reopened any more.
ALREADY_PAID = _("That day already has tips paid out.")


def refuse_on_settled(day: dt.date, message) -> None:
    """409 when ``day`` is approved: ``tip.day_settled`` with ``message``, or ``tip.day_paid`` when it cannot be reopened."""
    pool = Pool.objects.filter(day=day).first()
    if pool is None:
        return
    if day_paid(day, pool):
        raise Conflict(str(ALREADY_PAID), code="tip.day_paid")
    raise Conflict(str(message), code="tip.day_settled")


def pools():
    shares = PoolShare.objects.select_related("member__role").order_by("member__first_name", "member__last_name", "id")
    return Pool.objects.prefetch_related(Prefetch("shares", queryset=shares))


def pool_row(day: dt.date, pool: Pool | None) -> dict:
    paid = day_paid(day, pool)
    if pool is None:
        return {"id": None, "day": day, "settled": False, "settled_at": None, "settled_by": "", "paid": paid, "rows": [],
                "tips": 0, "declared": 0, "unassigned": 0}
    rows = [
        {"member_id": share.member_id, "member_name": share.member.full_name,
         "role_name": share.member.role.name if share.member.role else "", "worked_seconds": share.worked_seconds,
         "tips": share.tips, "declared": share.declared, "gives": share.gives, "receives": share.receives,
         "total": share.total}
        for share in pool.shares.all()
    ]
    by = person_names([pool.created_by]).get(pool.created_by, pool.created_by)
    return {"id": pool.id, "day": pool.day, "settled": True, "settled_at": pool.created_at, "settled_by": by,
            "paid": paid, "rows": rows, "tips": pool.tips, "declared": pool.declared, "unassigned": pool.unassigned}


def read_pool(day: dt.date) -> dict:
    return pool_row(day, pools().filter(day=day).first())


@operation(
    "tip.pool.get",
    kind="query",
    permission="tip.manage",
    input=PoolDayIn,
    output=PoolOut,
    expose_api=True,
    ai={
        "asks": {
            "en": ("is yesterday's tip split approved?", "how much was each one left on Friday's approved tips?"),
            "es": ("¿está aprobado el reparto de propinas de ayer?", "¿cuánto quedó a cada uno en el reparto aprobado del viernes?"),
        },
        "description": "One business day of the tip split: whether it is approved and, if so, each person's fixed "
        "share in cents (their tips, the cash they declared, what they gave, what they received and what was "
        "left to them), who approved it and when.",
    },
)
def get_pool(ctx: OperationContext, params: PoolDayIn) -> dict:
    """Reads one business day of the tip split: whether it is approved and, if so, each person's fixed share in cents
    and who approved it. An unapproved day's split is read with tip.policy.preview."""
    return read_pool(params.day)
