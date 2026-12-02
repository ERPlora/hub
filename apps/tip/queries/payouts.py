"""What is pending to pay each person of the team (TIP-F12): what was left to them on each approved day, less the cash
they declared that day (they already hold it), and, while the business has no split rules, their own tips of the days
not approved; less what was paid to them."""

from collections import defaultdict
from uuid import UUID

from django.db.models import F, QuerySet, Sum
from django.db.models.functions import TruncDate
from live.context import OperationContext
from live.operations import operation

from apps.staff.models import Member
from apps.tip.models import Payout, Pool, PoolShare, Rule, Tip
from apps.tip.schemas.pools import PendingIn, PendingOut
from base.business import business_zone


def _of(rows: QuerySet, member_id: UUID | None) -> QuerySet:
    return rows if member_id is None else rows.filter(member_id=member_id)


def _summed(rows: QuerySet, value) -> dict[UUID, int]:
    return {row["member_id"]: row["sum"] for row in rows.values("member_id").annotate(sum=Sum(value)).order_by()}


def _own_tips_not_approved(member_id: UUID | None) -> dict[UUID, int]:
    """Each one's active tips of the days not approved: theirs to be paid while the business has no split rules."""
    if Rule.objects.exists():
        return {}
    tips = _of(Tip.objects.filter(status=Tip.Status.ACTIVE, member__isnull=False), member_id)
    on_days = tips.annotate(day=TruncDate("created_at", tzinfo=business_zone()))
    return _summed(on_days.exclude(day__in=Pool.objects.values("day")), "amount")


def pending_rows(member_id: UUID | None = None) -> list[dict]:
    owed = defaultdict(int, _summed(_of(PoolShare.objects.all(), member_id), F("total") - F("declared")))
    for person, amount in _own_tips_not_approved(member_id).items():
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
    "tip.payout.pending",
    kind="query",
    permission="tip.manage",
    input=PendingIn,
    output=PendingOut,
    expose_api=True,
    ai={
        "asks": {
            "en": ("how much do we owe each one in tips?", "how much is still to pay Ana in tips?"),
            "es": ("¿cuánto debemos de propinas a cada uno?", "¿cuánto le queda por cobrar de propinas a Ana?"),
        },
        "description": "What is pending to pay each person of the team in tips (or one person), in cents: what was "
        "left to them on the approved days less the cash they declared, plus their own tips of the days not approved "
        "while there are no split rules; what was already paid; and what is still to pay.",
    },
)
def get_pending(ctx: OperationContext, params: PendingIn) -> dict:
    rows = pending_rows(params.member_id)
    return {"rows": rows, "pending": sum(max(row["pending"], 0) for row in rows)}
