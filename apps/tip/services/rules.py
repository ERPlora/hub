"""The rules of the split (TIP-F08, TIP-F09): created, changed and deleted by whoever manages tips, each with its event.
A rule's roles and tip-outs are written whole; the database keeps a role in one pool and two rules from one name."""

from decimal import Decimal

from django.db import IntegrityError
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload
from live.operations import atomic, operation
from live.outbox import record_event

from apps.sale.queries.business import actor
from apps.staff.models import Role
from apps.staff.queries.roles import role_for
from apps.tip import events
from apps.tip.models import Rule, RuleRole, RuleTipOut
from apps.tip.queries.policy import find_rule, read_rule
from apps.tip.schemas.split import NOTHING_TO_SPLIT, PoolRoleIn, RuleIn, RuleOut, RulePatchIn, RuleRefIn, TipOutIn

ROLE_IN_A_POOL = _("That role is already in a pool.")
RULE_NAME_TAKEN = _("There is already a rule with that name.")
SAME_ROLE = _("A role cannot give and receive in the same tip-out.")

RULE_NAME_UNIQUE = "tip_rule_name_unique"


def _pool(lines: list[PoolRoleIn]) -> list[tuple[Role, Decimal]]:
    pool = [(role_for(line.role_id, line.role), line.points) for line in lines]
    if len({role.id for role, _points in pool}) < len(pool):
        raise Conflict(str(ROLE_IN_A_POOL), code="tip.role_in_a_pool")
    return pool


def _tip_outs(lines: list[TipOutIn]) -> list[dict]:
    found = []
    for line in lines:
        giver, receiver = role_for(line.from_role_id, line.from_role), role_for(line.to_role_id, line.to_role)
        if giver.id == receiver.id:
            raise InvalidPayload(str(SAME_ROLE), fields={"tip_outs": str(SAME_ROLE)})
        found.append({"from_role": giver, "to_role": receiver, "percent": line.percent, "base": line.base})
    return found


def _save(rule: Rule, **options) -> None:
    try:
        with atomic():
            rule.save(**options)
    except IntegrityError as error:
        if RULE_NAME_UNIQUE not in str(error):
            raise
        raise Conflict(str(RULE_NAME_TAKEN), code="tip.rule_name_taken") from None


def _write_lines(rule: Rule, roles: list[PoolRoleIn] | None, tip_outs: list[TipOutIn] | None) -> None:
    """The rule's pool and tip-outs replaced by those given; ``None`` keeps them."""
    if roles is not None:
        pool = _pool(roles)
        RuleRole.objects.filter(rule=rule).delete()
        try:
            with atomic():
                RuleRole.objects.bulk_create(RuleRole(rule=rule, role=role, points=points) for role, points in pool)
        except IntegrityError:
            raise Conflict(str(ROLE_IN_A_POOL), code="tip.role_in_a_pool") from None
    if tip_outs is not None:
        handed = _tip_outs(tip_outs)
        RuleTipOut.objects.filter(rule=rule).delete()
        RuleTipOut.objects.bulk_create(RuleTipOut(rule=rule, **fields) for fields in handed)
    if not rule.roles.exists() and not rule.tip_outs.exists():
        raise InvalidPayload(str(NOTHING_TO_SPLIT), fields={"roles": str(NOTHING_TO_SPLIT)})


def _event(ctx: OperationContext, name: str, rule: dict) -> None:
    record_event(ctx, name, {"rule_id": str(rule["id"]), "name": rule["name"]})


@operation(
    "tip.rule.create",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="tip.manage",
    input=RuleIn,
    output=RuleOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "pool all the tips of waiters and bar, the kitchen with half the points, by hours",
                "waiters give 2 % of their sales to the kitchen",
            ),
            "es": (
                "todas las propinas de camareros y barra al bote, cocina con medio punto, por horas",
                "los camareros dan el 2 % de sus ventas a cocina",
            ),
        },
        "description": "Create a rule of the tip split. Its pool: Staff roles (by id or name) with their points; all the "
        "day's tips and declared cash of their people, with the pool's tips of no person, are shared among those who "
        "clocked in that day by points times hours (hours) or by points (equal); a role with 0 points puts in and "
        "receives nothing, and a role is in one pool only. Its tip-outs: a role hands a percentage of its day's sales "
        "without VAT (sales) or of its tips (tips) to another role, before the pool. It needs a pool or a tip-out.",
        "risk": "normal",
    },
)
def create_rule(ctx: OperationContext, data: RuleIn) -> dict:
    rule = Rule(name=data.name, split_by=data.split_by, created_by=actor(ctx), updated_by=actor(ctx))
    _save(rule)
    _write_lines(rule, data.roles, data.tip_outs)
    row = read_rule(rule.pk)
    _event(ctx, events.RULE_CREATED, row)
    return row


@operation(
    "tip.rule.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="tip.manage",
    input=RulePatchIn,
    output=RuleOut,
    expose_api=True,
    ai={
        "asks": {
            "en": ("share the Floor pool rule in equal parts", "put the bar in the tip pool Everyone with 1 point too"),
            "es": ("reparte la regla Bote de sala a partes iguales", "mete también a barra en el bote Todos con 1 punto"),
        },
        "description": "Change a rule of the tip split, by its id or its name: its name, how its pool is shared, or its "
        "pool's roles or its tip-outs, each list sent whole (it replaces the rule's). Read the rule first to keep what "
        "does not change.",
        "risk": "normal",
    },
)
def update_rule(ctx: OperationContext, data: RulePatchIn) -> dict:
    rule = find_rule(data, lock=True)
    if data.name is not None:
        rule.name = data.name
    if data.split_by is not None:
        rule.split_by = data.split_by
    rule.updated_by = actor(ctx)
    _save(rule)
    _write_lines(rule, data.roles, data.tip_outs)
    row = read_rule(rule.pk)
    _event(ctx, events.RULE_UPDATED, row)
    return row


@operation(
    "tip.rule.delete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="tip.manage",
    input=RuleRefIn,
    output=RuleOut,
    expose_api=True,
    ai={
        "asks": {
            "en": ("delete the tip rule Floor pool", "stop giving the kitchen part of the tips"),
            "es": ("borra la regla de propinas Bote de sala", "deja de dar a cocina parte de las propinas"),
        },
        "description": "Delete a rule of the tip split, by its id or its name, with its pool and its tip-outs: from then "
        "on its roles keep their own tips.",
        "risk": "high",
    },
)
def delete_rule(ctx: OperationContext, data: RuleRefIn) -> dict:
    rule = find_rule(data, lock=True)
    row = read_rule(rule.pk)
    rule.delete()
    _event(ctx, events.RULE_DELETED, row)
    return row
