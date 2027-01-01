"""Approving the split of a day and reopening it (TIP-F11): approving fixes each person's share as the day's split
answers it, and reopening drops it, unless someone of it was paid since."""

from django.db import IntegrityError
from django.db.models import Q
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import atomic, operation
from live.outbox import record_event

from apps.sale.queries.business import actor
from apps.staff.models import Member
from apps.tip import events
from apps.tip.models import Pool, PoolShare
from apps.tip.queries.late import late_of
from apps.tip.queries.payouts import day_paid
from apps.tip.queries.policy import day_split
from apps.tip.queries.pools import ALREADY_PAID, read_pool
from apps.tip.schemas.pools import PoolDayIn, PoolOut

NO_RULES = _("No distribution: each tip belongs to whoever served.")
ALREADY_SETTLED = _("That day is already distributed.")
NOT_SETTLED = _("That day is not distributed.")
SHIFTS_NOT_CLOSED = _(
    "Some working days of that day are not closed or are pending review: correct them in Time clock before approving."
)

#: What a share of the day's split keeps.
SHARE_FIELDS = ("member_id", "worked_seconds", "tips", "declared", "gives", "receives", "total")


def _fixed(day, by: str, split: dict) -> Pool:
    figures = {key: split[key] for key in ("tips", "declared", "unassigned")}
    try:
        with atomic():
            pool = Pool.objects.create(day=day, **figures, created_by=by, updated_by=by)
    except IntegrityError:
        raise Conflict(str(ALREADY_SETTLED), code="tip.day_settled") from None
    PoolShare.objects.bulk_create(
        PoolShare(pool=pool, **{key: row[key] for key in SHARE_FIELDS}) for row in split["rows"]
    )
    return pool


@operation(
    "tip.pool.settle",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="tip.manage",
    input=PoolDayIn,
    output=PoolOut,
    expose_api=True,
    ai={
        "asks": {
            "en": ("approve yesterday's tip split", "close the tips of Friday, the split is fine"),
            "es": ("aprueba el reparto de propinas de ayer", "cierra las propinas del viernes, el reparto está bien"),
        },
        "description": "Approve the tip split of a business day: each person's share, worked out under the rules of now "
        "from the whole team's day, is fixed in cents and becomes pending to pay; while approved, that day's tips and "
        "declarations do not change, and the tip of a sale charged later is owed apart to whoever served it. Refused without split rules, for a day with no tips, an already approved one, one "
        "up to which tips were paid without rules, or with a working day of that day open or waiting for review. Read "
        "tip.policy.preview of that day first.",
        "risk": "high",
        "preview": {"operation": "tip.policy.preview", "fields": ["tips", "declared", "unassigned"]},
    },
)
def settle(ctx: OperationContext, data: PoolDayIn) -> dict:
    """Approves the tip split of a business day: each person's share under the current rules is fixed in cents and
    becomes pending to pay. Refused without rules, with no tips or with a working day still open."""
    if day_paid(data.day, None):
        raise Conflict(str(ALREADY_PAID), code="tip.day_paid")
    split, unclosed = day_split(ctx, data.day)
    if not split["has_rules"]:
        raise Conflict(str(NO_RULES), code="tip.no_rules")
    if unclosed:
        raise Conflict(str(SHIFTS_NOT_CLOSED), code="tip.shifts_not_closed")
    pool = _fixed(data.day, actor(ctx), split)
    record_event(
        ctx,
        events.POOL_SETTLED,
        {"pool_id": str(pool.id), "day": pool.day.isoformat(), "people": len(split["rows"]), "total": pool.tips},
    )
    return read_pool(data.day)


@operation(
    "tip.pool.reopen",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="tip.manage",
    input=PoolDayIn,
    output=PoolOut,
    expose_api=True,
    ai={
        "asks": {
            "en": ("reopen yesterday's tip split, a tip was missing", "undo the approval of Friday's tips"),
            "es": ("reabre el reparto de propinas de ayer, faltaba una propina", "deshaz la aprobación de las propinas del viernes"),
        },
        "description": "Reopen an approved business day of the tip split: each one's fixed share is dropped, its tips "
        "and declarations can change again and it can be approved anew. Refused when someone of that day has been paid "
        "since it was approved.",
        "risk": "normal",
    },
)
def reopen(ctx: OperationContext, data: PoolDayIn) -> dict:
    """Reopens an approved business day of the tip split: the fixed shares are dropped, so its tips and declarations can
    change and it can be approved again. Refused once someone of that day has been paid."""
    pool = Pool.objects.select_for_update().filter(day=data.day).first()
    if pool is None:
        raise Conflict(str(NOT_SETTLED), code="tip.day_not_settled")
    # The same rows a payout locks, in one order: a payout still running to someone of the day is waited for and seen.
    people = Q(pk__in=pool.shares.values("member_id")) | Q(pk__in=late_of(data.day).values("member_id"))
    list(Member.objects.select_for_update().filter(people).order_by("pk"))
    if day_paid(data.day, pool):
        raise Conflict(str(ALREADY_PAID), code="tip.day_paid")
    pool_id = pool.id
    pool.delete()
    record_event(ctx, events.POOL_REOPENED, {"pool_id": str(pool_id), "day": data.day.isoformat()})
    return read_pool(data.day)
