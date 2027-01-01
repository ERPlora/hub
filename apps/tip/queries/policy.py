"""The split's reads (TIP-F08 to TIP-F10): its rules and the preview of a day, worked out by ``split`` from the day's
tips, declared cash, sales and the working days Time clock answers. The preview saves nothing; approving a day
(services/pools.py) fixes the same figures.

The day's split is money, so it is worked out from the whole team's working days and sales, read as the platform, never
as the caller sees them (as Staff's commissions): only whoever manages tips reads it."""

import datetime as dt
from collections import defaultdict
from uuid import UUID

from django.db.models import Prefetch, QuerySet, Sum
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext, system_context
from live.errors import Conflict, NotFound
from live.operations import operation

from apps.sale.schemas.fields import EmptyIn
from apps.staff.models import Member
from apps.tip.models import Declaration, Rule, RuleRole, RuleTipOut
from apps.tip.queries.days import business_today, sales_of_split, tips_of_split
from apps.tip.queries.shift_day import working_days_around
from apps.tip.queries.split import Handover, Person, Pool, split
from apps.tip.schemas.split import PolicyOut, PreviewIn, PreviewOut, RuleOut, RuleRefIn

RULE_NOT_FOUND = _("That rule no longer exists.")
ATTENDANCE_OFF = _("Time clock is not on: the distribution comes from the clocked working days.")
DAY_WITHOUT_TIPS = _("That day has no tips.")

#: A working day Time clock shows closed: neither open nor waiting for review.
CLOSED = "closed"


def attendance_off() -> Conflict:
    return Conflict(str(ATTENDANCE_OFF), code="tip.attendance_off")


def rules() -> QuerySet[Rule]:
    return Rule.objects.prefetch_related(
        Prefetch("roles", queryset=RuleRole.objects.select_related("role").order_by("role__name", "id")),
        Prefetch(
            "tip_outs",
            queryset=RuleTipOut.objects.select_related("from_role", "to_role").order_by(
                "from_role__name", "to_role__name", "id"
            ),
        ),
    )


def rule_row(rule: Rule) -> dict:
    return {
        "id": rule.id,
        "name": rule.name,
        "split_by": rule.split_by,
        "roles": [
            {"role_id": line.role_id, "role_name": line.role.name, "points": line.points} for line in rule.roles.all()
        ],
        "tip_outs": [
            {
                "from_role_id": out.from_role_id,
                "from_role_name": out.from_role.name,
                "to_role_id": out.to_role_id,
                "to_role_name": out.to_role.name,
                "percent": out.percent,
                "base": out.base,
            }
            for out in rule.tip_outs.all()
        ],
        "created_at": rule.created_at,
        "updated_at": rule.updated_at,
    }


def find_rule(ref: RuleRefIn, *, lock: bool = False) -> Rule:
    """The rule ``ref`` names, by its id or by its name in any case."""
    found = Rule.objects.select_for_update() if lock else Rule.objects.all()
    rule = (found.filter(pk=ref.id) if ref.id is not None else found.filter(name__iexact=ref.rule)).first()
    if rule is None:
        raise NotFound(str(RULE_NOT_FOUND), code="tip.rule_not_found")
    return rule


def read_rule(rule_id: UUID) -> dict:
    return rule_row(rules().get(pk=rule_id))


@operation(
    "tip.policy.get",
    kind="query",
    permission="tip.manage",
    input=EmptyIn,
    output=PolicyOut,
    expose_api=True,
    ai={
        "asks": {
            "en": ("how are the tips shared out?", "which roles are in the tip pool?"),
            "es": ("¿cómo se reparten las propinas?", "¿qué puestos están en el bote de propinas?"),
        },
        "description": "The rules of the tip split, by name: each one's pool (its roles with their points, shared by "
        "clocked hours or in equal parts) and its tip-outs (a role hands a percentage of its sales or tips to another). "
        "No rule: each tip belongs to whoever served.",
    },
)
def get_policy(ctx: OperationContext, params: EmptyIn) -> dict:
    """Lists the tip split rules, each with its pool of Staff roles and points and its tip-outs between roles. With no
    rule, each tip belongs to whoever served it."""
    return {"rules": [rule_row(rule) for rule in rules()]}


@operation(
    "tip.rule.get",
    kind="query",
    permission="tip.manage",
    input=RuleRefIn,
    output=RuleOut,
    expose_api=True,
    ai={
        "asks": {
            "en": ("show me the rule Floor pool", "what does the kitchen get in the tip rule Everyone?"),
            "es": ("enséñame la regla Bote de sala", "¿qué le toca a cocina en la regla Todos?"),
        },
        "description": "One rule of the tip split, by its id or its name: its pool's roles with their points, how its "
        "people share it and its tip-outs.",
    },
)
def get_rule(ctx: OperationContext, params: RuleRefIn) -> dict:
    """Reads one tip split rule, by its id or its name: its pool's roles and points, how they share it and its tip-outs.
    Every rule at once is read with tip.policy.get."""
    return read_rule(find_rule(params).pk)


def _sum_by(rows: QuerySet, key: str, field: str) -> dict:
    return {row[key]: row["total"] for row in rows.values(key).annotate(total=Sum(field)).order_by()}


def _around(platform: OperationContext, day: dt.date) -> list:
    """The working days around ``day`` its split reads. 409 ``tip.attendance_off`` with Time clock off."""
    working = working_days_around(platform, day)
    if working is None:
        raise attendance_off()
    return working


def _worked(working: list, day: dt.date) -> tuple[dict[UUID, int], bool]:
    """Seconds each person clocked in the working days begun on ``day``, and whether any of them is still open or
    waiting for review."""
    worked, unclosed = defaultdict(int), False
    for shift in working:
        if shift.work_date == day:
            worked[shift.member_id] += shift.worked_seconds or 0
            unclosed = unclosed or shift.status != CLOSED
    return worked, unclosed


def _pools(found: list[Rule]) -> list[Pool]:
    return [
        Pool(
            points={line.role_id: line.points for line in rule.roles.all()},
            by_hours=rule.split_by == Rule.SplitBy.HOURS,
            handovers=tuple(
                Handover(out.from_role_id, out.to_role_id, out.percent, out.base == RuleTipOut.Base.SALES)
                for out in rule.tip_outs.all()
            ),
        )
        for rule in found
    ]


def _people(members: list[Member], figures: dict[str, dict], worked: dict[UUID, int] | None) -> list[Person]:
    return [
        Person(
            member.id,
            member.role_id,
            tips=figures["tips"].get(member.id, 0),
            declared=figures["declared"].get(member.id, 0),
            sales=figures["sales"].get(member.id, 0),
            worked=None if worked is None else worked.get(member.id),
        )
        for member in members
    ]


def _line(member: Member, person: Person, share) -> dict:
    return {
        "member_id": member.id,
        "member_name": member.full_name,
        "role_name": member.role.name if member.role else "",
        "worked_seconds": person.worked,
        "tips": person.tips,
        "declared": person.declared,
        "gives": share.gives,
        "receives": share.receives,
        "total": person.own - share.gives + share.receives,
    }


@operation(
    "tip.policy.preview",
    kind="query",
    permission="tip.manage",
    input=PreviewIn,
    output=PreviewOut,
    expose_api=True,
    ai={
        "asks": {
            "en": ("how would today's tips be shared out?", "how much does each one get from yesterday's tip pool?"),
            "es": ("¿cómo quedaría el reparto de las propinas de hoy?", "¿cuánto le toca a cada uno del bote de ayer?"),
        },
        "description": "The preview of a business day's tip split (today unless said) under the rules of now, in "
        "cents, without saving anything: per person, their tips and the cash they declared that day, what they give "
        "(tip-outs and into the pool), what they receive and what is theirs after it; and the pool's tips no rule "
        "takes. With rules it needs Time clock on: who clocked in that day, and their hours.",
    },
)
def preview(ctx: OperationContext, params: PreviewIn) -> dict:
    """Previews the tip split of a business day (today by default) under the current rules, without saving anything. Per
    person: tips, declared cash, what they give, receive and keep; read it before tip.pool.settle."""
    split, unclosed = day_split(ctx, params.day or business_today())
    return {**split, "open_shifts": unclosed}


def day_split(ctx: OperationContext, day: dt.date) -> tuple[dict, bool]:
    """The split of ``day`` under the rules of now, as the preview answers it, and whether any working day of that day is
    still open or waiting for review. 409 ``tip.day_without_tips`` without tips nor declared cash."""
    tips = tips_of_split(day)
    figures = {
        "tips": _sum_by(tips.filter(member__isnull=False), "member_id", "amount"),
        "declared": _sum_by(Declaration.objects.filter(day=day), "member_id", "amount"),
    }
    total, declared = tips.aggregate(total=Sum("amount", default=0))["total"], sum(figures["declared"].values())
    if not total and not declared:
        raise Conflict(str(DAY_WITHOUT_TIPS), code="tip.day_without_tips")
    found = list(rules())
    platform = system_context(ctx.scope)
    working = _around(platform, day) if found else []
    worked, unclosed = _worked(working, day) if found else (None, False)
    figures["sales"] = sales_of_split(platform, day, working)
    ids = {*figures["tips"], *figures["declared"], *(worked or {})}
    members = sorted(
        Member.objects.filter(pk__in=ids).select_related("role"), key=lambda one: (one.full_name.casefold(), str(one.id))
    )
    people = _people(members, figures, worked)
    unassigned = total - sum(figures["tips"].values())
    shares, left = split(people, _pools(found), unassigned)
    rows = [_line(member, person, shares[member.id]) for member, person in zip(members, people, strict=True)]
    result = {"day": day, "has_rules": bool(found), "rows": rows, "tips": total, "declared": declared, "unassigned": left}
    return result, unclosed
