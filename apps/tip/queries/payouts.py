"""What is pending to pay each person of the team (TIP-F12): what was left to them on each approved day, less the cash
they declared that day (they already hold it); their late tips, recorded once their day was approved (``late``); and
their own tips of the days not approved on which those were theirs:
while the business has no split rules, and always on the days up to the last payout made without rules, which are not
split afterwards; less what was paid to them."""

import datetime as dt

from collections import defaultdict
from uuid import UUID

from django.db.models import F, Max, QuerySet, Sum
from live.context import OperationContext
from live.operations import operation

from apps.staff.models import Member
from apps.tip.models import Payout, Pool, PoolShare, Rule, Tip
from apps.tip.queries.days import day_of, split_day_expression
from apps.tip.queries.late import late, late_paid
from apps.tip.schemas.pools import PendingIn, PendingOut


def _of(rows: QuerySet, member_id: UUID | None) -> QuerySet:
    return rows if member_id is None else rows.filter(member_id=member_id)


def _summed(rows: QuerySet, value) -> dict[UUID, int]:
    return {row["member_id"]: row["sum"] for row in rows.values("member_id").annotate(sum=Sum(value)).order_by()}


def paid_as_their_own_through() -> dt.date | None:
    """The business day of the last payout made without split rules: up to it, each tip was whoever served's."""
    last = Payout.objects.filter(without_rules=True).aggregate(last=Max("created_at"))["last"]
    return None if last is None else day_of(last)


def day_paid(day: dt.date, pool: Pool | None) -> bool:
    """Tips of ``day`` are paid out: approved, to someone of it since then or of a late tip since it was recorded; not
    approved, up to the last payout made without split rules."""
    if pool is not None:
        people = pool.shares.values("member_id")
        since = Payout.objects.filter(member_id__in=people, created_at__gt=pool.created_at)
        return since.exists() or late_paid(day)
    through = paid_as_their_own_through()
    return through is not None and day <= through


def _own_tips(member_id: UUID | None) -> QuerySet[Tip]:
    return _of(Tip.objects.filter(status=Tip.Status.ACTIVE, member__isnull=False), member_id)


def _own_tips_not_approved(member_id: UUID | None) -> dict[UUID, int]:
    """Each one's active tips of the days not approved on which they were theirs."""
    tips = _own_tips(member_id)
    on_days = tips.annotate(day=split_day_expression())
    if Rule.objects.exists():
        through = paid_as_their_own_through()
        if through is None:
            return {}
        on_days = on_days.filter(day__lte=through)
    return _summed(on_days.exclude(day__in=Pool.objects.values("day")), "amount")


def pending_rows(member_id: UUID | None = None) -> list[dict]:
    owed = defaultdict(int, _summed(_of(PoolShare.objects.all(), member_id), F("total") - F("declared")))
    for own in (_own_tips_not_approved(member_id), _summed(late(_own_tips(member_id)), "amount")):
        for person, amount in own.items():
            owed[person] += amount
    paid = _summed(_of(Payout.objects.all(), member_id), "amount")
    members = Member.objects.filter(pk__in={*owed, *paid})
    rows = [
        {
            "member_id": person.id,
            "member_name": person.full_name,
            "owed": owed.get(person.id, 0),
            "paid": paid.get(person.id, 0),
            "pending": owed.get(person.id, 0) - paid.get(person.id, 0),
        }
        for person in members
    ]
    return sorted(rows, key=lambda row: (row["member_name"].casefold(), str(row["member_id"])))


def pending_of(member_id: UUID) -> int:
    rows = pending_rows(member_id)
    return rows[0]["pending"] if rows else 0


@operation(
    "tip.payout.due",
    kind="query",
    permission="tip.manage",
    input=PendingIn,
    output=PendingOut,
    expose_api=True,
    ai={
        "asks": {
            "en": ("how much do we owe each one in tips?", "how much do we owe Ana in tips?"),
            "es": ("¿cuánto debemos de propinas a cada uno?", "¿qué propinas tiene pendientes Ana?"),
        },
        "description": "What the business owes each person of the team in tips (or one person), in cents: what was "
        "left to them on the approved days less the cash they declared, plus their tips recorded once their day was "
        "approved, plus their own tips of the days not approved "
        "while there are no split rules, or up to the last payout while there were none; what was already paid to "
        "them; and what is left to pay them.",
    },
)
def get_pending(ctx: OperationContext, params: PendingIn) -> dict:
    """What the business still owes each team member in tips, or one member, in cents: what is owed from approved days,
    what was paid and what is left. Read it before tip.payout.add."""
    rows = pending_rows(params.member_id)
    return {"rows": rows, "pending": sum(max(row["pending"], 0) for row in rows)}
